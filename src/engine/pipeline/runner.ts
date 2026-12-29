// @lotr/engine/pipeline — Tier 4 Continuation Stack Runner (100% Headless, JSON-Serializable)
import { getActiveSeatsClockwise, getEffectiveCard, isEngagedWith, isEntityTextBlanked } from '../layers';
import { CardRegistryView, getShadowsOf, isEntityInPlay, moveEntityZoneRaw } from '../state';
import { assertNever, AtomicIntent, CardPromptSpec, ContinuationStep, EntityId, GameState, PendingPrompt, PromptOption } from '../types';
import { checkTier1CannotAndImmune, findAttackableEnemiesForSeat, findLegalAttackersForTarget, findLegalDefendersForAttack, findPlayableHandCardsInPlanning, findValidAttachmentHosts, getSeatMaxOptionalEngagements, isTargetCandidateLegal } from './legality';
import { clearLastingEffectsByDuration, enqueueIntents, enqueueScriptSteps, executeTier3AtomicMutation } from './mutations';
import { checkTier2Replacement, findMatchingTriggers } from './triggers';

export function drainPipeline(state: GameState, registry: CardRegistryView): PendingPrompt | null {
  if (state.pendingPrompt !== null) return state.pendingPrompt;

  while (state.continuationStack.length > 0 && state.outcome === null) {
    const step = state.continuationStack.pop();
    if (!step) break;

    switch (step.kind) {
      case 'CLEAR_WHILE_RESOLVING': {
        state.lastingEffects = state.lastingEffects.filter((e) => e.id !== step.effectId);
        break;
      }

      case 'CARD_SCRIPT_PROMPT': {
        const spec: CardPromptSpec = step.spec;
        if (spec.kind === 'PROMPT_TARGETS') {
          const legalIds = spec.candidateEntityIds.filter((cid) =>
            isTargetCandidateLegal(
              state,
              registry,
              spec.sourceEntityId,
              spec.seat,
              cid,
              spec.filterForIntent ?? 'ANY',
              spec.origin ?? 'player'
            )
          );
          if (legalIds.length === 0) break;
          const options: PromptOption[] = legalIds.map((cid) => ({
            optionId: `target-${cid}`,
            label: getEffectiveCard(state, registry, cid).title,
            entityId: cid,
          }));
          if (spec.optional) {
            options.push({ optionId: 'pass', label: 'Lewati / Batal', isPass: true });
          }
          state.continuationStack.push(step);
          state.pendingPrompt = {
            promptId: state.nextPromptId++,
            seatId: spec.seat,
            kind: 'TARGET',
            visibility: spec.visibility ?? 'PUBLIC',
            perilLocked: state.perilSeat !== null,
            title: spec.title,
            description: spec.description,
            legalOptions: options,
          };
          return state.pendingPrompt;
        } else {
          if (spec.choices.length === 0) break;
          const options: PromptOption[] = spec.choices.map((ch) => ({
            optionId: ch.choiceId,
            label: ch.label,
            entityId: ch.entityId,
            targetSeat: ch.targetSeat,
          }));
          if (spec.optional) {
            options.push({ optionId: 'pass', label: 'Lewati / Batal', isPass: true });
          }
          state.continuationStack.push(step);
          state.pendingPrompt = {
            promptId: state.nextPromptId++,
            seatId: spec.seat,
            kind: 'CHOICE',
            visibility: spec.visibility ?? 'PUBLIC',
            perilLocked: state.perilSeat !== null,
            title: spec.title,
            description: spec.description,
            privateEntityIds: spec.privateEntityIds,
            legalOptions: options,
          };
          return state.pendingPrompt;
        }
      }

      case 'SAILING_PEEK_RESOLUTION': {
        const lookedIds = state.sharedZones.EncounterDeck.slice(0, step.lookCount);
        let successes = 0;
        for (const eid of lookedIds) {
          const ent = state.entities[eid];
          if (ent?.sailingSuccessIcon) successes += 1;
          moveEntityZoneRaw(state, eid, { scope: 'shared', zone: 'EncounterDiscard' });
        }
        state.actionWindowsForbidden = false;
        if (successes > 0) {
          state.continuationStack.push({
            kind: 'INTENT',
            intent: {
              type: 'SHIFT_HEADING',
              direction: 'BETTER',
              steps: successes,
              origin: 'framework',
            },
          });
        }
        break;
      }

      case 'RUN_TRIGGER': {
        const ent = state.entities[step.sourceEntityId];
        if (!ent) break;
        const def = registry.getCard(ent.code);
        const rule = def?.triggers?.find((t) => t.id === step.triggerId);
        if (!rule) break;
        const steps = rule.resolve({
          state,
          registry,
          self: ent,
          seat: step.seat,
          event: step.triggeringEvent,
        });
        enqueueScriptSteps(state, steps);
        break;
      }

      case 'OFFER_FORCED_BATCH': {
        if (step.items.length === 0) break;
        if (step.items.length === 1) {
          const only = step.items[0]!;
          state.continuationStack.push({
            kind: 'RUN_TRIGGER',
            sourceEntityId: only.sourceEntityId,
            triggerId: only.triggerId,
            seat: only.seat,
            triggeringEvent: step.triggeringEvent,
          });
          break;
        }
        const options: PromptOption[] = step.items.map((it, idx) => ({
          optionId: `forced-${idx}`,
          label: it.label,
          entityId: it.sourceEntityId,
          triggerId: it.triggerId,
        }));
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: state.firstPlayer,
          kind: 'ORDER_SIMULTANEOUS_FORCED',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: 'Urutan Efek Wajib (Forced)',
          description: 'Pemain pertama memilih efek Forced mana yang dijalankan lebih dahulu.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'OFFER_RESPONSES': {
        if (step.items.length === 0) break;
        const first = step.items[0]!;
        const sameSeatItems = step.items.filter((x) => x.seat === first.seat);
        const options: PromptOption[] = [
          ...sameSeatItems.map((it, idx) => ({
            optionId: `resp-${idx}`,
            label:
              it.costResourceAmount && it.costResourceAmount > 0
                ? `${it.label} (${it.costResourceAmount} bekal)`
                : it.label,
            entityId: it.sourceEntityId,
            triggerId: it.triggerId,
          })),
          { optionId: 'pass', label: 'Lewati (Tidak memicu Response)', isPass: true },
        ];
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: first.seat,
          kind:
            step.triggeringEvent.type === 'WHEN_REVEALED_EFFECT'
              ? 'CANCEL_INTERRUPT'
              : 'RESPONSE_WINDOW',
          visibility: 'PUBLIC',
          perilLocked: state.perilSeat !== null,
          title:
            step.triggeringEvent.type === 'WHEN_REVEALED_EFFECT'
              ? 'Interupsi Saat Terungkap (When Revealed)'
              : 'Jendela Respons (Response)',
          description:
            state.perilSeat !== null
              ? `Peril aktif: hanya Pemain ${first.seat + 1} yang boleh merespons.`
              : `Pemain ${first.seat + 1} dapat memicu Response atau melewati.`,
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'ACTION_WINDOW_LOOP': {
        if (state.actionWindowsForbidden) break;
        const activeSeats =
          state.perilSeat !== null
            ? [state.perilSeat]
            : getActiveSeatsClockwise(state, state.firstPlayer);
        if (activeSeats.length === 0 || step.consecutivePasses >= activeSeats.length) {
          break;
        }
        const seat = activeSeats.includes(step.nextSeat) ? step.nextSeat : activeSeats[0]!;
        const actionOptions: PromptOption[] = [];

        for (const ent of Object.values(state.entities)) {
          if ((ent.controller ?? ent.owner) !== seat) continue;
          if (!isEntityInPlay(ent)) continue;
          if (isEntityTextBlanked(state, registry, ent.entityId)) continue;
          const def = registry.getCard(ent.code);
          if (!def?.actions) continue;
          for (const act of def.actions) {
            if (act.phaseRestriction && act.phaseRestriction !== state.phase) continue;
            if (act.valourRequired && (state.seats[seat]?.threat ?? 0) < 40) continue;
            if (act.condition(state, ent, seat, registry)) {
              actionOptions.push({
                optionId: `act-${ent.entityId}-${act.id}`,
                label: `${def.title}: ${act.label}`,
                entityId: ent.entityId,
                triggerId: act.id,
              });
            }
          }
        }

        if (actionOptions.length === 0) {
          const idx = activeSeats.indexOf(seat);
          const nextSeat = activeSeats[(idx + 1) % activeSeats.length]!;
          state.continuationStack.push({
            kind: 'ACTION_WINDOW_LOOP',
            windowId: step.windowId,
            nextSeat,
            consecutivePasses: step.consecutivePasses + 1,
          });
          break;
        }

        actionOptions.push({ optionId: 'pass', label: 'Selesai / Lewati Aksi', isPass: true });
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: seat,
          kind: 'ACTION_WINDOW',
          visibility: 'PUBLIC',
          perilLocked: state.perilSeat !== null,
          title: `Jendela Aksi (${state.phase})`,
          description: `Pemain ${seat + 1} dapat menjalankan Action: atau melewati prioritas.`,
          legalOptions: actionOptions,
        };
        return state.pendingPrompt;
      }

      // ======================================================================
      // FULL INTERACTIVE FRAMEWORK STEPS (Phases 2, 3, 4, 5, 6)
      // ======================================================================

      case 'PLANNING_SEAT_LOOP': {
        const remaining = step.remainingSeats.filter((s) => !state.seats[s]?.eliminated);
        if (remaining.length === 0) break;
        const currentSeat = remaining[0]!;
        const playableIds = findPlayableHandCardsInPlanning(state, registry, currentSeat);
        if (playableIds.length === 0) {
          if (remaining.length > 1) {
            state.continuationStack.push({
              kind: 'PLANNING_SEAT_LOOP',
              remainingSeats: remaining.slice(1),
            });
          }
          break;
        }
        const options: PromptOption[] = playableIds.map((hid) => {
          const eff = getEffectiveCard(state, registry, hid);
          return {
            optionId: `play-${hid}`,
            label: `Mainkan ${eff.title} (${eff.resourceCost} bekal)`,
            entityId: hid,
          };
        });
        options.push({ optionId: 'pass', label: 'Selesai Merencanakan', isPass: true });
        state.continuationStack.push({ kind: 'PLANNING_SEAT_LOOP', remainingSeats: remaining });
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: currentSeat,
          kind: 'PLANNING_ACTION',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Fase Persiapan — Pemain ${currentSeat + 1}`,
          description: 'Pilih kartu dari tangan untuk dimainkan atau selesai merencanakan.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'PLANNING_ATTACH_HOST': {
        const validHosts = step.candidateHostIds.filter((hid) => Boolean(state.entities[hid]));
        if (validHosts.length === 0) break;
        const options: PromptOption[] = validHosts.map((hid) => ({
          optionId: `host-${hid}`,
          label: `Pasang pada ${getEffectiveCard(state, registry, hid).title}`,
          entityId: hid,
        }));
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: step.seat,
          kind: 'TARGET',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: 'Pilih Sasaran Perlengkapan',
          description: `Pilih sasaran untuk ${getEffectiveCard(state, registry, step.attachmentId).title}.`,
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'QUEST_CHOOSE_ACTIVE_QUEST': {
        const sideQuestIds = state.sharedZones.StagingArea.filter((eid) => {
          const t = getEffectiveCard(state, registry, eid).effectiveType;
          return t === 'Player Side Quest' || t === 'Encounter Side Quest';
        });
        if (sideQuestIds.length === 0) break;
        // If already explicitly chosen and still in staging, keep it; otherwise ask First Player!
        if (
          state.activeQuestTargetId !== null &&
          sideQuestIds.includes(state.activeQuestTargetId)
        ) {
          break;
        }
        const mainQId = state.sharedZones.ActiveQuest[0];
        const options: PromptOption[] = [];
        if (mainQId !== undefined) {
          options.push({
            optionId: `qtarget-${mainQId}`,
            label: `Misi Utama: ${getEffectiveCard(state, registry, mainQId).title}`,
            entityId: mainQId,
          });
        }
        for (const sqId of sideQuestIds) {
          const sqEff = getEffectiveCard(state, registry, sqId);
          options.push({
            optionId: `qtarget-${sqId}`,
            label: `Misi Sampingan: ${sqEff.title} (${sqEff.questMode})`,
            entityId: sqId,
          });
        }
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: state.firstPlayer,
          kind: 'QUEST_SELECT_TARGET',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: 'Pilih Misi Aktif Fase Ini',
          description: 'Pemain pertama memilih misi yang menjadi tujuan kemajuan pada fase Misi ini.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'QUEST_COMMIT_SEAT_LOOP': {
        const remaining = step.remainingSeats.filter((s) => !state.seats[s]?.eliminated);
        if (remaining.length === 0) break;
        const currentSeat = remaining[0]!;
        const seatObj = state.seats[currentSeat];
        const candidates = (seatObj?.zones.PlayArea ?? []).filter((eid) => {
          const ent = state.entities[eid];
          if (!ent || ent.committedToQuest || ent.exhausted) return false;
          const eff = getEffectiveCard(state, registry, eid);
          const isChar =
            eff.effectiveType === 'Hero' ||
            eff.effectiveType === 'Ally' ||
            eff.effectiveType === 'Objective-Ally';
          if (!isChar) return false;
          if (eff.restrictions.has('CANNOT_COMMIT_TO_QUEST')) return false;
          if (!eff.doesNotExhaustToQuest && eff.restrictions.has('CANNOT_EXHAUST')) return false;
          return true;
        });

        if (candidates.length === 0) {
          if (remaining.length > 1) {
            state.continuationStack.push({
              kind: 'QUEST_COMMIT_SEAT_LOOP',
              remainingSeats: remaining.slice(1),
            });
          }
          break;
        }

        const options: PromptOption[] = candidates.map((cid) => {
          const eff = getEffectiveCard(state, registry, cid);
          return {
            optionId: `commit-${cid}`,
            label: `Utus ${eff.title} (WP ${eff.willpower} / ATK ${eff.attack} / DEF ${eff.defense})`,
            entityId: cid,
          };
        });
        options.push({ optionId: 'pass', label: 'Selesai Mengirim ke Misi', isPass: true });
        state.continuationStack.push({ kind: 'QUEST_COMMIT_SEAT_LOOP', remainingSeats: remaining });
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: currentSeat,
          kind: 'QUEST_COMMIT',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Komitmen Misi — Pemain ${currentSeat + 1}`,
          description: 'Pilih karakter untuk dikirim ke misi atau lanjutkan.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'TRAVEL_PHASE_PROMPT': {
        if (state.sharedZones.ActiveLocation.length > 0) break;
        const stagingLocs = state.sharedZones.StagingArea.filter((eid) => {
          const eff = getEffectiveCard(state, registry, eid);
          return (
            eff.effectiveType === 'Location' &&
            !eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA')
          );
        });
        if (stagingLocs.length === 0) break;

        const options: PromptOption[] = stagingLocs.map((lid) => {
          const eff = getEffectiveCard(state, registry, lid);
          return {
            optionId: `travel-${lid}`,
            label: `Bepergian ke ${eff.title} (${eff.questPoints} QP)`,
            entityId: lid,
          };
        });
        options.push({ optionId: 'pass', label: 'Tidak Bepergian', isPass: true });
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: state.firstPlayer,
          kind: 'TRAVEL_CHOICE',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: 'Fase Perjalanan (Travel)',
          description: 'Pemain pertama dapat memilih satu lokasi di area ancaman untuk menjadi lokasi aktif.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'OPTIONAL_ENGAGE_SEAT_LOOP': {
        const remaining = step.remainingSeats.filter((s) => !state.seats[s]?.eliminated);
        if (remaining.length === 0) break;
        const currentSeat = remaining[0]!;
        const already = step.engagedCountForCurrentSeat ?? 0;
        const maxAllowed = getSeatMaxOptionalEngagements(state, registry, currentSeat);
        const engageableEnemies =
          already < maxAllowed
            ? state.sharedZones.StagingArea.filter((eid) => {
                const eff = getEffectiveCard(state, registry, eid);
                return (
                  (eff.effectiveType === 'Enemy' || eff.effectiveType === 'Ship-Enemy') &&
                  !eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA')
                );
              })
            : [];

        if (engageableEnemies.length === 0) {
          if (remaining.length > 1) {
            state.continuationStack.push({
              kind: 'OPTIONAL_ENGAGE_SEAT_LOOP',
              remainingSeats: remaining.slice(1),
              engagedCountForCurrentSeat: 0,
            });
          }
          break;
        }

        const options: PromptOption[] = engageableEnemies.map((eid) => {
          const eff = getEffectiveCard(state, registry, eid);
          return {
            optionId: `opteng-${eid}`,
            label: `Hadapi ${eff.title} (Ambang ${eff.engagementCost})`,
            entityId: eid,
          };
        });
        options.push({ optionId: 'pass', label: 'Lewati Hadapi Sukarela', isPass: true });
        state.continuationStack.push({
          kind: 'OPTIONAL_ENGAGE_SEAT_LOOP',
          remainingSeats: remaining,
          engagedCountForCurrentSeat: already,
        });
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: currentSeat,
          kind: 'OPTIONAL_ENGAGE',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Hadapi Sukarela — Pemain ${currentSeat + 1}`,
          description: 'Kamu boleh menarik musuh dari area ancaman secara sukarela.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'ENGAGEMENT_CHECK_LOOP': {
        const activeSeats = getActiveSeatsClockwise(state, state.firstPlayer);
        if (activeSeats.length === 0 || step.consecutivePasses >= activeSeats.length) {
          break;
        }
        const seat = activeSeats.includes(step.nextSeat) ? step.nextSeat : activeSeats[0]!;
        const seatThreat = state.seats[seat]?.threat ?? 0;
        const curIdx = activeSeats.indexOf(seat);
        const clockwiseNext = activeSeats[(curIdx + 1) % activeSeats.length]!;

        const eligible = state.sharedZones.StagingArea.map((eid) =>
          getEffectiveCard(state, registry, eid)
        ).filter(
          (eff) =>
            (eff.effectiveType === 'Enemy' || eff.effectiveType === 'Ship-Enemy') &&
            !eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA') &&
            seatThreat >= eff.engagementCost
        );

        if (eligible.length === 0) {
          state.continuationStack.push({
            kind: 'ENGAGEMENT_CHECK_LOOP',
            nextSeat: clockwiseNext,
            consecutivePasses: step.consecutivePasses + 1,
          });
          break;
        }

        const maxCost = Math.max(...eligible.map((e) => e.engagementCost));
        const topTied = eligible.filter((e) => e.engagementCost === maxCost);

        if (topTied.length === 1) {
          // Push next seat's check below, then execute ENGAGE_ENEMY (and all Forced/Responses!) first!
          state.continuationStack.push({
            kind: 'ENGAGEMENT_CHECK_LOOP',
            nextSeat: clockwiseNext,
            consecutivePasses: 0,
          });
          state.continuationStack.push({
            kind: 'INTENT',
            intent: {
              type: 'ENGAGE_ENEMY',
              enemyId: topTied[0]!.entityId,
              seat,
              origin: 'framework',
            },
          });
          break;
        }

        // Multiple enemies tied for highest engagementCost -> player chooses which engages first!
        const options: PromptOption[] = topTied.map((eff) => ({
          optionId: `engtie-${eff.entityId}`,
          label: `${eff.title} (Ambang ${eff.engagementCost})`,
          entityId: eff.entityId,
        }));
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: seat,
          kind: 'ENGAGEMENT_TIEBREAKER',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Pemeriksaan Pertemuan — Pemain ${seat + 1}`,
          description: `Beberapa musuh memiliki ambang pertemuan tertinggi yang sama (${maxCost}). Pilih yang dihadapi lebih dulu.`,
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'COMBAT_ENEMY_ATTACK_QUEUE': {
        const nextPair = step.remainingAttacks[0];
        if (!nextPair) {
          state.attackingEnemyId = null;
          break;
        }
        const restQueue = step.remainingAttacks.slice(1);
        if (restQueue.length > 0) {
          state.continuationStack.push({
            kind: 'COMBAT_ENEMY_ATTACK_QUEUE',
            remainingAttacks: restQueue,
          });
        }
        const enemyEnt = state.entities[nextPair.enemyId];
        const seatObj = state.seats[nextPair.defendingSeat];
        if (!enemyEnt || !isEntityInPlay(enemyEnt) || !seatObj || seatObj.eliminated) {
          break;
        }
        const enemyEff = getEffectiveCard(state, registry, nextPair.enemyId);
        if (enemyEff.restrictions.has('CANNOT_ATTACK')) {
          break;
        }
        state.continuationStack.push({
          kind: 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK',
          enemyId: nextPair.enemyId,
          defendingSeat: nextPair.defendingSeat,
          stage: 'DECLARE_DEFENDER',
          defenderId: null,
        });
        break;
      }

      case 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK': {
        const enemyEnt = state.entities[step.enemyId];
        const seatObj = state.seats[step.defendingSeat];
        if (!enemyEnt || !isEntityInPlay(enemyEnt) || !seatObj || seatObj.eliminated) {
          state.attackingEnemyId = null;
          break;
        }
        const enemyEff = getEffectiveCard(state, registry, step.enemyId);
        if (enemyEff.restrictions.has('CANNOT_ATTACK')) {
          state.attackingEnemyId = null;
          break;
        }
        state.attackingEnemyId = step.enemyId;

        if (step.stage === 'DECLARE_DEFENDER') {
          const defenders = findLegalDefendersForAttack(state, registry, step.defendingSeat);
          if (defenders.length === 0) {
            state.continuationStack.push({
              kind: 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK',
              enemyId: step.enemyId,
              defendingSeat: step.defendingSeat,
              stage: 'REVEAL_SHADOW',
              defenderId: null,
            });
            break;
          }
          const options: PromptOption[] = defenders.map((did) => {
            const dEff = getEffectiveCard(state, registry, did);
            const sentinelTag =
              dEff.controller !== step.defendingSeat
                ? ` [Sentinel P${(dEff.controller ?? 0) + 1}]`
                : '';
            return {
              optionId: `def-${did}`,
              label: `Bertahan dengan ${dEff.title} (DEF ${dEff.defense}, HP ${dEff.remainingHitPoints})${sentinelTag}`,
              entityId: did,
            };
          });
          options.push({
            optionId: 'undefended',
            label: 'Biarkan Tak Terbela (Undefended)',
            isPass: true,
          });
          state.continuationStack.push(step);
          state.pendingPrompt = {
            promptId: state.nextPromptId++,
            seatId: step.defendingSeat,
            kind: 'COMBAT_DECLARE_DEFENDER',
            visibility: 'PUBLIC',
            perilLocked: false,
            title: `Serangan ${enemyEff.title} (ATK ${enemyEff.attack})`,
            description: `Pemain ${step.defendingSeat + 1} memilih pembela atau membiarkan serangan tak terbela.`,
            legalOptions: options,
          };
          return state.pendingPrompt;
        }

        if (step.stage === 'REVEAL_SHADOW') {
          state.continuationStack.push({
            kind: 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK',
            enemyId: step.enemyId,
            defendingSeat: step.defendingSeat,
            stage: 'APPLY_DAMAGE',
            defenderId: step.defenderId,
          });

          const shadows = getShadowsOf(state, step.enemyId);
          for (let i = shadows.length - 1; i >= 0; i--) {
            const sh = shadows[i];
            if (!sh) continue;
            sh.faceDown = false;
            const shDef = registry.getCard(sh.code);
            if (shDef?.shadowEffect && !isEntityTextBlanked(state, registry, sh.entityId)) {
              const shadowSteps = shDef.shadowEffect({
                state,
                registry,
                shadowCard: sh,
                attackingEnemy: enemyEnt,
                defendingSeat: step.defendingSeat,
                defenderId: step.defenderId,
              });
              enqueueScriptSteps(state, shadowSteps);
            }
          }
          break;
        }

        // stage === 'APPLY_DAMAGE'
        const shadows = getShadowsOf(state, step.enemyId);
        for (const sh of shadows) {
          moveEntityZoneRaw(state, sh.entityId, { scope: 'shared', zone: 'EncounterDiscard' });
        }
        state.attackingEnemyId = null;

        // Golden Combat Rule: If the declared defender left play / died during Shadow resolution,
        // the attack IMMEDIATELY becomes Undefended!
        const activeDefender =
          step.defenderId !== null &&
          state.entities[step.defenderId] &&
          isEntityInPlay(state.entities[step.defenderId]!)
            ? state.entities[step.defenderId]!
            : null;

        const latestEnemyEff = getEffectiveCard(state, registry, step.enemyId);

        if (activeDefender) {
          const defEff = getEffectiveCard(state, registry, activeDefender.entityId);
          const dmg = Math.max(0, latestEnemyEff.attack - defEff.defense);
          if (dmg > 0) {
            state.continuationStack.push({
              kind: 'INTENT',
              intent: {
                type: 'DEAL_DAMAGE',
                targetId: activeDefender.entityId,
                amount: dmg,
                origin: 'encounter',
              },
            });
          }
          break;
        }

        // Undefended damage -> must be assigned to a single Hero controlled by `defendingSeat`!
        const undefDmg = latestEnemyEff.attack;
        if (undefDmg <= 0) break;

        const controlledHeroes = seatObj.zones.PlayArea.filter(
          (eid) => getEffectiveCard(state, registry, eid).effectiveType === 'Hero'
        );
        if (controlledHeroes.length === 0) break;
        if (controlledHeroes.length === 1) {
          state.continuationStack.push({
            kind: 'INTENT',
            intent: {
              type: 'DEAL_DAMAGE',
              targetId: controlledHeroes[0]!,
              amount: undefDmg,
              origin: 'encounter',
            },
          });
          break;
        }

        const options: PromptOption[] = controlledHeroes.map((hid) => {
          const hEff = getEffectiveCard(state, registry, hid);
          return {
            optionId: `undef-${hid}-${undefDmg}`,
            label: `${hEff.title} menerima ${undefDmg} luka (Sisa HP ${hEff.remainingHitPoints})`,
            entityId: hid,
          };
        });
        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: step.defendingSeat,
          kind: 'COMBAT_ASSIGN_UNDEFENDED',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Luka Serangan Tak Terbela (${undefDmg} luka)`,
          description: `Pilih 1 Hero milik Pemain ${step.defendingSeat + 1} untuk menerima seluruh luka serangan ${latestEnemyEff.title}.`,
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'COMBAT_PLAYER_ATTACK_SEAT_LOOP': {
        const remaining = step.remainingSeats.filter((s) => !state.seats[s]?.eliminated);
        if (remaining.length === 0) break;
        const currentSeat = remaining[0]!;
        const targets = findAttackableEnemiesForSeat(
          state,
          registry,
          currentSeat,
          step.attackedEnemyIdsThisSeat
        );
        if (targets.length === 0) {
          if (remaining.length > 1) {
            state.continuationStack.push({
              kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
              remainingSeats: remaining.slice(1),
              attackedEnemyIdsThisSeat: [],
            });
          }
          break;
        }

        const options: PromptOption[] = targets.map((eid) => {
          const eff = getEffectiveCard(state, registry, eid);
          return {
            optionId: `atkfoe-${eid}`,
            label: `Serang ${eff.title} (DEF ${eff.defense}, HP ${eff.remainingHitPoints})`,
            entityId: eid,
          };
        });
        options.push({ optionId: 'pass', label: 'Selesai Menyerang', isPass: true });
        state.continuationStack.push({
          kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
          remainingSeats: remaining,
          attackedEnemyIdsThisSeat: step.attackedEnemyIdsThisSeat,
        });
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: currentSeat,
          kind: 'COMBAT_CHOOSE_ENEMY',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Serangan Pemain — Pemain ${currentSeat + 1}`,
          description: 'Pilih musuh yang ingin diserang atau selesai menyerang.',
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      case 'COMBAT_DECLARE_ATTACKERS_STEP': {
        const availAttackers = findLegalAttackersForTarget(
          state,
          registry,
          step.attackingSeat,
          step.targetEnemyId
        ).filter((aid) => !step.selectedAttackerIds.includes(aid));

        if (availAttackers.length === 0 && step.selectedAttackerIds.length === 0) {
          state.continuationStack.push({
            kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
            remainingSeats: step.remainingSeats,
            attackedEnemyIdsThisSeat: [
              ...step.attackedEnemyIdsThisSeat,
              step.targetEnemyId,
            ],
          });
          break;
        }

        state.combatTargetEnemyId = step.targetEnemyId;
        const options: PromptOption[] = availAttackers.map((aid) => {
          const aEff = getEffectiveCard(state, registry, aid);
          const rangedTag =
            aEff.controller !== step.attackingSeat
              ? ` [Ranged P${(aEff.controller ?? 0) + 1}]`
              : '';
          return {
            optionId: `addatk-${aid}`,
            label: `Ikutkan ${aEff.title} (ATK ${aEff.attack})${rangedTag}`,
            entityId: aid,
          };
        });
        const currentPower = step.selectedAttackerIds.reduce(
          (acc, aid) => acc + getEffectiveCard(state, registry, aid).attack,
          0
        );
        const enemyEff = getEffectiveCard(state, registry, step.targetEnemyId);
        state.combatTargetEnemyId = null;

        if (step.selectedAttackerIds.length > 0) {
          options.push({
            optionId: 'launch',
            label: `Lancarkan Serangan (Total ATK ${currentPower} vs DEF ${enemyEff.defense})`,
          });
        }
        options.push({ optionId: 'cancel', label: 'Batalkan Serangan Ini', isPass: true });

        state.continuationStack.push(step);
        state.pendingPrompt = {
          promptId: state.nextPromptId++,
          seatId: step.attackingSeat,
          kind: 'COMBAT_DECLARE_ATTACKERS',
          visibility: 'PUBLIC',
          perilLocked: false,
          title: `Pilih Penyerang -> ${enemyEff.title}`,
          description: `Total serangan saat ini: ${currentPower} melawan Pertahanan ${enemyEff.defense}.`,
          legalOptions: options,
        };
        return state.pendingPrompt;
      }

      // ======================================================================
      // FOUR-TIER ATOMIC INTENT EXECUTION
      // ======================================================================

      case 'INTENT': {
        const intent = step.intent;

        // --- TIER 1: 'Cannot' & 'Immune' Gate ---
        const t1 = checkTier1CannotAndImmune(state, registry, intent);
        if (!t1.allowed) {
          state.eventHistory.push({
            eventId: state.nextEventId++,
            intent,
            status: 'BLOCKED_CANNOT_OR_IMMUNE',
            reason: t1.reason,
          });
          break;
        }

        // --- TIER 2A: Cancel Interrupts before When Revealed resolves (Serializable `eventUid`!) ---
        if (intent.type === 'WHEN_REVEALED_EFFECT' && !intent.cancelChecked) {
          const checkedIntent: AtomicIntent = { ...intent, cancelChecked: true };
          const cancelers = findMatchingTriggers(
            state,
            registry,
            'Response',
            'WHEN_REVEALED_EFFECT_WOULD_RESOLVE',
            checkedIntent
          );
          if (cancelers.length > 0) {
            state.continuationStack.push({ kind: 'INTENT', intent: checkedIntent });
            state.continuationStack.push({
              kind: 'OFFER_RESPONSES',
              items: cancelers,
              triggeringEvent: checkedIntent,
            });
            break;
          }
        }

        if (intent.type === 'WHEN_REVEALED_EFFECT' && intent.canceled) {
          const ent = state.entities[intent.entityId];
          if (ent) {
            const eff = getEffectiveCard(state, registry, intent.entityId);
            if (eff.effectiveType === 'Treachery') {
              moveEntityZoneRaw(state, intent.entityId, {
                scope: 'shared',
                zone: 'EncounterDiscard',
              });
            }
          }
          state.perilSeat = null;
          state.eventHistory.push({
            eventId: state.nextEventId++,
            intent,
            status: 'CANCELED',
            reason: 'When Revealed effect canceled',
          });
          break;
        }

        // --- TIER 2B: Replacement Effects ('instead') ---
        const replacementSteps = checkTier2Replacement(state, registry, intent);
        if (replacementSteps !== null) {
          state.eventHistory.push({
            eventId: state.nextEventId++,
            intent,
            status: 'REPLACED',
          });
          enqueueScriptSteps(state, replacementSteps);
          break;
        }

        // --- TIER 3: Atomic State Mutation & 'Forced:' Queue ---
        const followUps = executeTier3AtomicMutation(state, registry, intent);
        state.eventHistory.push({
          eventId: state.nextEventId++,
          intent,
          status: 'RESOLVED',
        });
        if (state.outcome !== null) break;

        // Tier 4 Responses pushed FIRST onto LIFO stack so Tier 3 Forced triggers always resolve BEFORE them!
        const responses = findMatchingTriggers(
          state,
          registry,
          'Response',
          'AFTER_INTENT_RESOLVED',
          intent
        );
        if (responses.length > 0) {
          state.continuationStack.push({
            kind: 'OFFER_RESPONSES',
            items: responses,
            triggeringEvent: intent,
          });
        }

        const forced = findMatchingTriggers(
          state,
          registry,
          'Forced',
          'AFTER_INTENT_RESOLVED',
          intent
        );
        if (forced.length > 0) {
          state.continuationStack.push({
            kind: 'OFFER_FORCED_BATCH',
            items: forced,
            triggeringEvent: intent,
          });
        }

        for (let i = followUps.length - 1; i >= 0; i--) {
          const fu = followUps[i];
          if (fu !== undefined) state.continuationStack.push(fu);
        }
        break;
      }

      default:
        assertNever(step);
    }
  }

  return state.pendingPrompt;
}

