// @lotr/engine/pipeline — Tier 3 Atomic State Mutations & Continuation Enqueueing (100% Headless)
import { getActiveSeatsClockwise, getEffectiveCard, isEntityTextBlanked } from '../layers';
import { CardRegistryView, getAttachmentsOf, getShadowsOf, isEntityInPlay, moveEntityZoneRaw, shuffleInPlace } from '../state';
import { assertNever, AtomicIntent, CardEntity, CompassHeading, ContinuationStep, EntityId, GameState, ScriptStep, SeatId, ZoneId } from '../types';
import { findMatchingTriggers } from './triggers';

const HEADING_ORDER: readonly CompassHeading[] = [
  'OnCourse',
  'SlightlyOffCourse',
  'OffCourse',
  'BadlyOffCourse',
] as const;

function checkSeatHeroSurvival(
  state: GameState,
  registry: CardRegistryView,
  seatId: SeatId
): AtomicIntent | null {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return null;
  const hasAnyEffectiveHero = seat.zones.PlayArea.some((eid) => {
    const eff = getEffectiveCard(state, registry, eid);
    return eff.effectiveType === 'Hero';
  });
  if (!hasAnyEffectiveHero) {
    return {
      type: 'ELIMINATE_SEAT',
      seat: seatId,
      reason: 'Seluruh Hero pemain telah gugur atau meninggalkan permainan.',
      origin: 'framework',
    };
  }
  return null;
}

function discardZoneForEntity(
  state: GameState,
  registry: CardRegistryView,
  entityId: EntityId
): ZoneId {
  const ent = state.entities[entityId];
  if (!ent) return { scope: 'shared', zone: 'EncounterDiscard' };
  const eff = getEffectiveCard(state, registry, entityId);
  if (ent.owner !== null) {
    if (eff.effectiveType === 'Hero') {
      return { scope: 'seat', seat: ent.owner, zone: 'DeadPile' };
    }
    if (eff.keywords.includes('Encounter')) {
      return { scope: 'shared', zone: 'RemovedFromGame' };
    }
    return { scope: 'seat', seat: ent.owner, zone: 'PlayerDiscard' };
  }
  return { scope: 'shared', zone: 'EncounterDiscard' };
}

export function scriptStepToContinuation(step: ScriptStep): ContinuationStep {
  if (step.type === 'SCRIPT_PROMPT') {
    return { kind: 'CARD_SCRIPT_PROMPT', spec: step.prompt };
  }
  return { kind: 'INTENT', intent: step };
}

export function enqueueScriptSteps(state: GameState, steps: readonly ScriptStep[]): void {
  for (let i = steps.length - 1; i >= 0; i--) {
    const item = steps[i];
    if (item !== undefined) {
      state.continuationStack.push(scriptStepToContinuation(item));
    }
  }
}

export function enqueueIntents(state: GameState, intents: readonly AtomicIntent[]): void {
  enqueueScriptSteps(state, intents);
}

export function executeTier3AtomicMutation(
  state: GameState,
  registry: CardRegistryView,
  intent: AtomicIntent
): ContinuationStep[] {
  const followUps: ContinuationStep[] = [];

  switch (intent.type) {
    case 'DEAL_DAMAGE': {
      const ent = state.entities[intent.targetId];
      if (!ent) break;
      ent.damage += intent.amount;
      const eff = getEffectiveCard(state, registry, intent.targetId);
      if (
        eff.hitPoints > 0 &&
        eff.remainingHitPoints <= 0 &&
        !eff.restrictions.has('CANNOT_BE_DESTROYED')
      ) {
        const dest: ZoneId =
          eff.victoryPoints > 0
            ? { scope: 'shared', zone: 'VictoryDisplay' }
            : discardZoneForEntity(state, registry, intent.targetId);
        followUps.push({
          kind: 'INTENT',
          intent: { type: 'MOVE_ENTITY', entityId: intent.targetId, to: dest, origin: 'framework' },
        });
      }
      break;
    }
    case 'HEAL_DAMAGE': {
      const ent = state.entities[intent.targetId];
      if (!ent) break;
      ent.damage = Math.max(0, ent.damage - intent.amount);
      break;
    }
    case 'PLACE_PROGRESS': {
      const ent = state.entities[intent.targetId];
      if (!ent) break;
      ent.progress += intent.amount;
      const eff = getEffectiveCard(state, registry, intent.targetId);
      if (eff.questPoints > 0 && ent.progress >= eff.questPoints) {
        if (eff.effectiveType === 'Location') {
          const dest: ZoneId =
            eff.victoryPoints > 0
              ? { scope: 'shared', zone: 'VictoryDisplay' }
              : { scope: 'shared', zone: 'EncounterDiscard' };
          followUps.push({
            kind: 'INTENT',
            intent: { type: 'MOVE_ENTITY', entityId: ent.entityId, to: dest, origin: 'framework' },
          });
        } else if (
          eff.effectiveType === 'Player Side Quest' ||
          eff.effectiveType === 'Encounter Side Quest'
        ) {
          if (state.activeQuestTargetId === ent.entityId) {
            state.activeQuestTargetId = null;
          }
          followUps.push({
            kind: 'INTENT',
            intent: {
              type: 'MOVE_ENTITY',
              entityId: ent.entityId,
              to: { scope: 'shared', zone: 'VictoryDisplay' },
              origin: 'framework',
            },
          });
        } else if (eff.effectiveType === 'Quest') {
          const nextQ = state.sharedZones.QuestDeck[0];
          if (nextQ !== undefined) {
            followUps.push(
              {
                kind: 'INTENT',
                intent: {
                  type: 'MOVE_ENTITY',
                  entityId: ent.entityId,
                  to: { scope: 'shared', zone: 'VictoryDisplay' },
                  origin: 'framework',
                },
              },
              {
                kind: 'INTENT',
                intent: {
                  type: 'MOVE_ENTITY',
                  entityId: nextQ,
                  to: { scope: 'shared', zone: 'ActiveQuest' },
                  origin: 'framework',
                },
              }
            );
          } else {
            followUps.push({
              kind: 'INTENT',
              intent: {
                type: 'WIN_ALL',
                reason: `Tahap misi terakhir (${eff.title}) tuntas!`,
                origin: 'framework',
              },
            });
          }
        }
      }
      break;
    }
    case 'CHANGE_THREAT': {
      const seat = state.seats[intent.seat];
      if (!seat) break;
      seat.threat = Math.max(0, seat.threat + intent.delta);
      if (seat.threat >= 50) {
        followUps.push({
          kind: 'INTENT',
          intent: {
            type: 'ELIMINATE_SEAT',
            seat: intent.seat,
            reason: 'Ancaman mencapai 50.',
            origin: 'framework',
          },
        });
      }
      break;
    }
    case 'ELIMINATE_SEAT': {
      const seat = state.seats[intent.seat];
      if (!seat || seat.eliminated) break;
      seat.eliminated = true;
      seat.eliminationReason = intent.reason;
      const anyAlive = state.seatOrder.some((sid) => !state.seats[sid]?.eliminated);
      if (!anyAlive) {
        followUps.push({
          kind: 'INTENT',
          intent: { type: 'DEFEAT_ALL', reason: intent.reason, origin: 'framework' },
        });
      }
      break;
    }
    case 'DEFEAT_ALL': {
      state.outcome = { result: 'LOSS', reason: intent.reason };
      state.pendingPrompt = null;
      state.continuationStack = [];
      break;
    }
    case 'WIN_ALL': {
      state.outcome = { result: 'WIN', reason: intent.reason };
      state.pendingPrompt = null;
      state.continuationStack = [];
      break;
    }
    case 'MOVE_ENTITY': {
      const ent = state.entities[intent.entityId];
      if (!ent) break;
      const wasInPlay = isEntityInPlay(ent);
      const wasBlanked = wasInPlay ? isEntityTextBlanked(state, registry, ent.entityId) : false;
      const prevOwnerOrCtrl = ent.controller ?? ent.owner;

      const willStayInPlay =
        (intent.to.scope === 'shared' &&
          (intent.to.zone === 'ActiveQuest' ||
            intent.to.zone === 'StagingArea' ||
            intent.to.zone === 'ActiveLocation')) ||
        (intent.to.scope === 'seat' &&
          (intent.to.zone === 'PlayArea' ||
            intent.to.zone === 'EngagementArea' ||
            intent.to.zone === 'ThreatDial' ||
            intent.to.zone === 'RingBearerZone')) ||
        intent.to.scope === 'attached';

      if (wasInPlay && !willStayInPlay) {
        const attachments = getAttachmentsOf(state, ent.entityId);
        for (const att of attachments) {
          const attDest: ZoneId =
            intent.to.scope === 'shared' && intent.to.zone === 'RemovedFromGame'
              ? { scope: 'shared', zone: 'RemovedFromGame' }
              : discardZoneForEntity(state, registry, att.entityId);
          followUps.push({
            kind: 'INTENT',
            intent: {
              type: 'MOVE_ENTITY',
              entityId: att.entityId,
              to: attDest,
              origin: intent.origin ?? 'framework',
            },
          });
        }
        const shadows = getShadowsOf(state, ent.entityId);
        for (const sh of shadows) {
          moveEntityZoneRaw(state, sh.entityId, { scope: 'shared', zone: 'EncounterDiscard' });
        }
        ent.exhausted = false;
        ent.committedToQuest = false;
        ent.damage = 0;
        ent.progress = 0;
        ent.resources = 0;
      }

      moveEntityZoneRaw(state, intent.entityId, intent.to);

      if (wasInPlay && !willStayInPlay) {
        const def = registry.getCard(ent.code);
        if (def?.onMovedFromPlayCheck) {
          const checkIntents = def.onMovedFromPlayCheck(state, ent, wasBlanked, intent.to);
          for (const ci of checkIntents) {
            followUps.push({ kind: 'INTENT', intent: ci });
          }
        }
        if (prevOwnerOrCtrl !== null && state.seats[prevOwnerOrCtrl]) {
          const elim = checkSeatHeroSurvival(state, registry, prevOwnerOrCtrl);
          if (elim) followUps.push({ kind: 'INTENT', intent: elim });
        }
      }
      break;
    }
    case 'ATTACH_ENTITY': {
      moveEntityZoneRaw(state, intent.attachmentId, { scope: 'attached', hostId: intent.hostId });
      break;
    }
    case 'ATTACH_TO_DIAL': {
      moveEntityZoneRaw(state, intent.attachmentId, {
        scope: 'seat',
        seat: intent.seat,
        zone: 'ThreatDial',
      });
      break;
    }
    case 'READY_ENTITY': {
      const ent = state.entities[intent.entityId];
      if (ent) ent.exhausted = false;
      break;
    }
    case 'EXHAUST_ENTITY': {
      const ent = state.entities[intent.entityId];
      if (ent) ent.exhausted = true;
      break;
    }
    case 'ADD_RESOURCES': {
      const ent = state.entities[intent.entityId];
      if (ent) ent.resources += intent.amount;
      break;
    }
    case 'SPEND_RESOURCES': {
      const ent = state.entities[intent.entityId];
      if (ent) ent.resources = Math.max(0, ent.resources - intent.amount);
      break;
    }
    case 'DRAW_CARDS': {
      const seat = state.seats[intent.seat];
      if (!seat) break;
      for (let i = 0; i < intent.count; i++) {
        const top = seat.zones.PlayerDeck[0];
        if (top === undefined) break;
        moveEntityZoneRaw(state, top, { scope: 'seat', seat: intent.seat, zone: 'Hand' });
      }
      break;
    }
    case 'DISCARD_CARD': {
      const dest = discardZoneForEntity(state, registry, intent.entityId);
      followUps.push({
        kind: 'INTENT',
        intent: { type: 'MOVE_ENTITY', entityId: intent.entityId, to: dest, origin: intent.origin },
      });
      break;
    }
    case 'ENGAGE_ENEMY': {
      moveEntityZoneRaw(state, intent.enemyId, {
        scope: 'seat',
        seat: intent.seat,
        zone: 'EngagementArea',
      });
      break;
    }
    case 'COMMIT_CHARACTER': {
      const ent = state.entities[intent.entityId];
      if (ent) ent.committedToQuest = true;
      break;
    }
    case 'REVEAL_ENCOUNTER': {
      if (
        state.sharedZones.EncounterDeck.length === 0 &&
        state.sharedZones.EncounterDiscard.length > 0
      ) {
        const recycled = state.sharedZones.EncounterDiscard.splice(0);
        for (const eid of recycled) {
          moveEntityZoneRaw(state, eid, { scope: 'shared', zone: 'EncounterDeck' });
        }
        shuffleInPlace(state, state.sharedZones.EncounterDeck);
      }
      const topId = state.sharedZones.EncounterDeck[0];
      if (topId === undefined) break;
      const ent = state.entities[topId];
      if (!ent) break;
      const def = registry.getCard(ent.code);
      const eff = getEffectiveCard(state, registry, topId);

      if (eff.keywords.includes('Encounter') && eff.effectiveType === 'Ally') {
        moveEntityZoneRaw(state, topId, { scope: 'seat', seat: intent.seat, zone: 'PlayArea' });
      } else if (eff.effectiveType !== 'Treachery') {
        moveEntityZoneRaw(state, topId, { scope: 'shared', zone: 'StagingArea' });
      }

      if (eff.keywords.includes('Peril')) {
        state.perilSeat = intent.seat;
      }

      const doomedVal = eff.keywordValues['Doomed'] ?? (eff.keywords.includes('Doomed') ? 1 : 0);
      if (doomedVal > 0) {
        for (const sid of getActiveSeatsClockwise(state, state.firstPlayer)) {
          followUps.push({
            kind: 'INTENT',
            intent: { type: 'CHANGE_THREAT', seat: sid, delta: doomedVal, origin: 'encounter' },
          });
        }
      }

      if (def?.whenRevealed && !eff.isTextBlanked) {
        followUps.push({
          kind: 'INTENT',
          intent: {
            type: 'WHEN_REVEALED_EFFECT',
            entityId: topId,
            seat: intent.seat,
            eventUid: state.nextEventId++,
            origin: 'encounter',
            uncancelable: eff.keywords.includes('Encounter'),
          },
        });
      } else if (eff.effectiveType === 'Treachery') {
        moveEntityZoneRaw(state, topId, { scope: 'shared', zone: 'EncounterDiscard' });
        state.perilSeat = null;
      }

      if (eff.keywords.includes('Surge')) {
        followUps.push({
          kind: 'INTENT',
          intent: { type: 'REVEAL_ENCOUNTER', seat: intent.seat, origin: 'encounter' },
        });
      }
      break;
    }
    case 'WHEN_REVEALED_EFFECT': {
      const ent = state.entities[intent.entityId];
      if (!ent) break;
      const def = registry.getCard(ent.code);
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (def?.whenRevealed && !eff.isTextBlanked) {
        const generated = def.whenRevealed(state, ent, intent.seat, registry);
        for (const gs of generated) {
          followUps.push(scriptStepToContinuation(gs));
        }
      }
      if (eff.effectiveType === 'Treachery') {
        moveEntityZoneRaw(state, intent.entityId, { scope: 'shared', zone: 'EncounterDiscard' });
      }
      state.perilSeat = null;
      break;
    }
    case 'SHIFT_HEADING': {
      if (state.heading === null) state.heading = 'OnCourse';
      const idx = HEADING_ORDER.indexOf(state.heading);
      const delta = intent.direction === 'WORSE' ? intent.steps : -intent.steps;
      const nextIdx = Math.max(0, Math.min(HEADING_ORDER.length - 1, idx + delta));
      state.heading = HEADING_ORDER[nextIdx] ?? 'OnCourse';
      break;
    }
    case 'PERFORM_SAILING_TEST': {
      state.actionWindowsForbidden = true;
      for (const cid of intent.committedCharacterIds) {
        const cEnt = state.entities[cid];
        if (cEnt && !cEnt.exhausted) cEnt.exhausted = true;
      }
      followUps.push({
        kind: 'SAILING_PEEK_RESOLUTION',
        lookCount: intent.committedCharacterIds.length,
        committedIds: intent.committedCharacterIds,
      });
      break;
    }
    case 'TICK_TIME_COUNTERS': {
      const targets =
        intent.entityId !== undefined
          ? [state.entities[intent.entityId]].filter((x): x is CardEntity => x !== undefined)
          : Object.values(state.entities).filter((x) => isEntityInPlay(x) && x.timeCounters > 0);
      for (const t of targets) {
        if (t.timeCounters > 0) {
          t.timeCounters -= 1;
          if (t.timeCounters === 0) {
            const timeForced = findMatchingTriggers(
              state,
              registry,
              'Forced',
              'ON_TIME_DEPLETED',
              intent
            ).filter((tr) => tr.sourceEntityId === t.entityId);
            if (timeForced.length > 0) {
              followUps.push({
                kind: 'OFFER_FORCED_BATCH',
                items: timeForced,
                triggeringEvent: intent,
              });
            }
          }
        }
      }
      break;
    }
    case 'APPLY_LASTING_EFFECT': {
      const effectId = state.nextEffectId++;
      state.lastingEffects.push({
        id: effectId,
        sourceEntityId: intent.sourceEntityId ?? null,
        sourceCode:
          intent.sourceEntityId != null
            ? state.entities[intent.sourceEntityId]?.code ?? null
            : null,
        label: intent.label,
        duration: intent.duration,
        targetEntityIds: intent.targetEntityIds,
        targetSeats: intent.targetSeats,
        modification: intent.modification,
      });
      break;
    }
    default:
      assertNever(intent);
  }

  return followUps;
}


export function clearLastingEffectsByDuration(
  state: GameState,
  duration: 'EndOfPhase' | 'EndOfQuest' | 'EndOfCombat' | 'EndOfRound'
): void {
  state.lastingEffects = state.lastingEffects.filter((e) => e.duration !== duration);
}

