// @lotr/engine/pipeline — Event-Sourcing Serializable Prompt Decision Handler (100% Headless)
import { getActiveQuestEntityId, getActiveSeatsClockwise, getEffectiveCard, isEntityTextBlanked } from '../layers';
import { CardRegistryView, moveEntityZoneRaw } from '../state';
import { AtomicIntent, GameState, PendingPrompt, PlayerDecision } from '../types';
import { findValidAttachmentHosts } from './legality';
import { enqueueIntents, enqueueScriptSteps } from './mutations';
import { spendSeatSphereResources } from './resources';
import { drainPipeline } from './runner';
import { findMatchingTriggers } from './triggers';

export function submitPromptDecision(
  state: GameState,
  registry: CardRegistryView,
  decision: PlayerDecision
): PendingPrompt | null {
  const prompt = state.pendingPrompt;
  if (!prompt) {
    throw new Error('No pendingPrompt is awaiting a decision');
  }
  if (decision.promptId !== prompt.promptId) {
    throw new Error(`Prompt ID mismatch: expected ${prompt.promptId}, got ${decision.promptId}`);
  }
  if (decision.seatId !== prompt.seatId) {
    throw new Error(`Seat mismatch: prompt belongs to seat ${prompt.seatId}, got ${decision.seatId}`);
  }
  const chosen = prompt.legalOptions.find((o) => o.optionId === decision.optionId);
  if (!chosen) {
    throw new Error(`Illegal optionId '${decision.optionId}' for prompt ${prompt.promptId}`);
  }

  state.actionLog.push(decision);
  state.pendingPrompt = null;

  const topStep = state.continuationStack.pop();
  if (!topStep) return drainPipeline(state, registry);

  switch (topStep.kind) {
    case 'CARD_SCRIPT_PROMPT': {
      if (chosen.isPass) break;
      const spec = topStep.spec;
      const srcEnt = state.entities[spec.sourceEntityId];
      if (!srcEnt) break;
      const def = registry.getCard(srcEnt.code);
      const handler = def?.promptHandlers?.[spec.handlerId];
      if (!handler) break;
      const nextSteps = handler({
        state,
        registry,
        self: srcEnt,
        seat: spec.seat,
        selectedEntityId: chosen.entityId,
        selectedSeat: chosen.targetSeat,
        choiceId: chosen.optionId,
        payload: spec.payload ?? {},
      });
      enqueueScriptSteps(state, nextSteps);
      break;
    }

    case 'OFFER_FORCED_BATCH': {
      const idx = Number(decision.optionId.replace('forced-', ''));
      const picked = topStep.items[idx];
      const remaining = topStep.items.filter((_, i) => i !== idx);
      if (remaining.length > 0) {
        state.continuationStack.push({
          kind: 'OFFER_FORCED_BATCH',
          items: remaining,
          triggeringEvent: topStep.triggeringEvent,
        });
      }
      if (picked) {
        state.continuationStack.push({
          kind: 'RUN_TRIGGER',
          sourceEntityId: picked.sourceEntityId,
          triggerId: picked.triggerId,
          seat: picked.seat,
          triggeringEvent: topStep.triggeringEvent,
        });
      }
      break;
    }

    case 'OFFER_RESPONSES': {
      if (chosen.isPass) {
        const remainingOtherSeats = topStep.items.filter((x) => x.seat !== prompt.seatId);
        if (remainingOtherSeats.length > 0) {
          state.continuationStack.push({
            kind: 'OFFER_RESPONSES',
            items: remainingOtherSeats,
            triggeringEvent: topStep.triggeringEvent,
          });
        }
        break;
      }

      const sameSeatItems = topStep.items.filter((x) => x.seat === prompt.seatId);
      const idx = Number(decision.optionId.replace('resp-', ''));
      const picked = sameSeatItems[idx];
      if (!picked) break;

      const srcEnt = state.entities[picked.sourceEntityId];
      const srcDef = srcEnt ? registry.getCard(srcEnt.code) : undefined;
      if (picked.costResourceAmount && picked.costResourceAmount > 0) {
        spendSeatSphereResources(
          state,
          registry,
          picked.seat,
          srcDef?.sphere,
          picked.costResourceAmount
        );
      }
      if (picked.discardSelfFromHand && srcEnt) {
        moveEntityZoneRaw(state, srcEnt.entityId, {
          scope: 'seat',
          seat: picked.seat,
          zone: 'PlayerDiscard',
        });
      }

      // Immutable `eventUid`-based cancel update on `state.continuationStack`!
      // Works 100% reliably even if `state` underwent JSON.stringify/parse or structuredClone mid-prompt!
      if (
        prompt.kind === 'CANCEL_INTERRUPT' &&
        topStep.triggeringEvent.type === 'WHEN_REVEALED_EFFECT'
      ) {
        const targetUid = topStep.triggeringEvent.eventUid;
        state.continuationStack = state.continuationStack.map((frame) => {
          if (
            frame.kind === 'INTENT' &&
            frame.intent.type === 'WHEN_REVEALED_EFFECT' &&
            frame.intent.eventUid === targetUid
          ) {
            return {
              kind: 'INTENT',
              intent: { ...frame.intent, canceled: true },
            };
          }
          return frame;
        });
      }

      const remaining = topStep.items.filter((x) => x !== picked);
      if (remaining.length > 0 && prompt.kind !== 'CANCEL_INTERRUPT') {
        state.continuationStack.push({
          kind: 'OFFER_RESPONSES',
          items: remaining,
          triggeringEvent: topStep.triggeringEvent,
        });
      }
      state.continuationStack.push({
        kind: 'RUN_TRIGGER',
        sourceEntityId: picked.sourceEntityId,
        triggerId: picked.triggerId,
        seat: picked.seat,
        triggeringEvent: topStep.triggeringEvent,
      });
      break;
    }

    case 'ACTION_WINDOW_LOOP': {
      const activeSeats =
        state.perilSeat !== null
          ? [state.perilSeat]
          : getActiveSeatsClockwise(state, state.firstPlayer);
      const curIdx = Math.max(0, activeSeats.indexOf(prompt.seatId));
      const nextSeat =
        activeSeats[(curIdx + 1) % Math.max(1, activeSeats.length)] ?? prompt.seatId;

      if (chosen.isPass) {
        state.continuationStack.push({
          kind: 'ACTION_WINDOW_LOOP',
          windowId: topStep.windowId,
          nextSeat,
          consecutivePasses: topStep.consecutivePasses + 1,
        });
      } else if (chosen.entityId !== undefined && chosen.triggerId !== undefined) {
        const ent = state.entities[chosen.entityId];
        const def = ent ? registry.getCard(ent.code) : undefined;
        const act = def?.actions?.find((a) => a.id === chosen.triggerId);
        state.continuationStack.push({
          kind: 'ACTION_WINDOW_LOOP',
          windowId: topStep.windowId,
          nextSeat,
          consecutivePasses: 0,
        });
        if (ent && act) {
          const steps = act.execute(state, ent, prompt.seatId, registry);
          enqueueScriptSteps(state, steps);
        }
      }
      break;
    }

    case 'PLANNING_SEAT_LOOP': {
      const currentSeat = prompt.seatId;
      if (chosen.isPass || chosen.entityId === undefined) {
        const rest = topStep.remainingSeats.slice(1);
        if (rest.length > 0) {
          state.continuationStack.push({ kind: 'PLANNING_SEAT_LOOP', remainingSeats: rest });
        }
        break;
      }

      const cardId = chosen.entityId;
      const ent = state.entities[cardId];
      if (!ent) break;
      const def = registry.getCard(ent.code);
      const eff = getEffectiveCard(state, registry, cardId);
      spendSeatSphereResources(state, registry, currentSeat, def?.sphere, eff.resourceCost);

      if (eff.effectiveType === 'Attachment') {
        if (def?.attachesToThreatDial) {
          state.continuationStack.push(topStep);
          state.continuationStack.push({
            kind: 'INTENT',
            intent: {
              type: 'ATTACH_TO_DIAL',
              attachmentId: cardId,
              seat: currentSeat,
              origin: 'player',
            },
          });
        } else {
          const hosts = findValidAttachmentHosts(state, registry, currentSeat, cardId);
          if (hosts.length === 1) {
            state.continuationStack.push(topStep);
            state.continuationStack.push({
              kind: 'INTENT',
              intent: {
                type: 'ATTACH_ENTITY',
                attachmentId: cardId,
                hostId: hosts[0]!,
                origin: 'player',
                sourceSeat: currentSeat,
              },
            });
          } else if (hosts.length > 1) {
            state.continuationStack.push({
              kind: 'PLANNING_ATTACH_HOST',
              seat: currentSeat,
              attachmentId: cardId,
              candidateHostIds: hosts,
              remainingSeats: topStep.remainingSeats,
            });
          }
        }
      } else if (eff.effectiveType === 'Player Side Quest') {
        state.continuationStack.push(topStep);
        state.continuationStack.push({
          kind: 'INTENT',
          intent: {
            type: 'MOVE_ENTITY',
            entityId: cardId,
            to: { scope: 'shared', zone: 'StagingArea' },
            origin: 'player',
          },
        });
      } else if (eff.effectiveType === 'Event') {
        state.continuationStack.push(topStep);
        state.continuationStack.push({
          kind: 'INTENT',
          intent: {
            type: 'MOVE_ENTITY',
            entityId: cardId,
            to: { scope: 'seat', seat: currentSeat, zone: 'PlayerDiscard' },
            origin: 'player',
          },
        });
        if (def?.onPlay) {
          enqueueScriptSteps(state, def.onPlay(state, ent, currentSeat, registry));
        }
      } else {
        // Ally or Treasure -> enters PlayArea of `currentSeat`
        state.continuationStack.push(topStep);
        if (def?.onPlay) {
          enqueueScriptSteps(state, def.onPlay(state, ent, currentSeat, registry));
        }
        state.continuationStack.push({
          kind: 'INTENT',
          intent: {
            type: 'MOVE_ENTITY',
            entityId: cardId,
            to: { scope: 'seat', seat: currentSeat, zone: 'PlayArea' },
            origin: 'player',
          },
        });
      }
      break;
    }

    case 'PLANNING_ATTACH_HOST': {
      state.continuationStack.push({
        kind: 'PLANNING_SEAT_LOOP',
        remainingSeats: topStep.remainingSeats,
      });
      if (chosen.entityId !== undefined) {
        state.continuationStack.push({
          kind: 'INTENT',
          intent: {
            type: 'ATTACH_ENTITY',
            attachmentId: topStep.attachmentId,
            hostId: chosen.entityId,
            origin: 'player',
            sourceSeat: topStep.seat,
          },
        });
      }
      break;
    }

    case 'QUEST_CHOOSE_ACTIVE_QUEST': {
      if (chosen.entityId !== undefined) {
        const mainQ = state.sharedZones.ActiveQuest[0];
        state.activeQuestTargetId = chosen.entityId === mainQ ? null : chosen.entityId;
      }
      break;
    }

    case 'QUEST_COMMIT_SEAT_LOOP': {
      const currentSeat = prompt.seatId;
      if (chosen.isPass || chosen.entityId === undefined) {
        const rest = topStep.remainingSeats.slice(1);
        if (rest.length > 0) {
          state.continuationStack.push({ kind: 'QUEST_COMMIT_SEAT_LOOP', remainingSeats: rest });
        }
        break;
      }
      const charId = chosen.entityId;
      const eff = getEffectiveCard(state, registry, charId);
      state.continuationStack.push(topStep);
      const commitSteps: AtomicIntent[] = [];
      if (!eff.doesNotExhaustToQuest) {
        commitSteps.push({ type: 'EXHAUST_ENTITY', entityId: charId, origin: 'player' });
      }
      commitSteps.push({
        type: 'COMMIT_CHARACTER',
        entityId: charId,
        seat: currentSeat,
        origin: 'player',
      });
      enqueueIntents(state, commitSteps);
      break;
    }

    case 'TRAVEL_PHASE_PROMPT': {
      if (chosen.isPass || chosen.entityId === undefined) break;
      const locId = chosen.entityId;
      const locEnt = state.entities[locId];
      const locDef = locEnt ? registry.getCard(locEnt.code) : undefined;
      state.continuationStack.push({
        kind: 'INTENT',
        intent: {
          type: 'MOVE_ENTITY',
          entityId: locId,
          to: { scope: 'shared', zone: 'ActiveLocation' },
          origin: 'framework',
        },
      });
      if (locEnt && locDef?.travelCost && !isEntityTextBlanked(state, registry, locId)) {
        enqueueScriptSteps(state, locDef.travelCost(state, locEnt, state.firstPlayer, registry));
      }
      break;
    }

    case 'OPTIONAL_ENGAGE_SEAT_LOOP': {
      const currentSeat = prompt.seatId;
      if (chosen.isPass || chosen.entityId === undefined) {
        const rest = topStep.remainingSeats.slice(1);
        if (rest.length > 0) {
          state.continuationStack.push({
            kind: 'OPTIONAL_ENGAGE_SEAT_LOOP',
            remainingSeats: rest,
            engagedCountForCurrentSeat: 0,
          });
        }
        break;
      }
      state.continuationStack.push({
        kind: 'OPTIONAL_ENGAGE_SEAT_LOOP',
        remainingSeats: topStep.remainingSeats,
        engagedCountForCurrentSeat: (topStep.engagedCountForCurrentSeat ?? 0) + 1,
      });
      state.continuationStack.push({
        kind: 'INTENT',
        intent: {
          type: 'ENGAGE_ENEMY',
          enemyId: chosen.entityId,
          seat: currentSeat,
          origin: 'player',
        },
      });
      break;
    }

    case 'ENGAGEMENT_CHECK_LOOP': {
      const activeSeats = getActiveSeatsClockwise(state, state.firstPlayer);
      const curIdx = Math.max(0, activeSeats.indexOf(prompt.seatId));
      const clockwiseNext =
        activeSeats[(curIdx + 1) % Math.max(1, activeSeats.length)] ?? prompt.seatId;
      state.continuationStack.push({
        kind: 'ENGAGEMENT_CHECK_LOOP',
        nextSeat: clockwiseNext,
        consecutivePasses: 0,
      });
      if (chosen.entityId !== undefined) {
        state.continuationStack.push({
          kind: 'INTENT',
          intent: {
            type: 'ENGAGE_ENEMY',
            enemyId: chosen.entityId,
            seat: prompt.seatId,
            origin: 'framework',
          },
        });
      }
      break;
    }

    case 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK': {
      if (prompt.kind === 'COMBAT_DECLARE_DEFENDER') {
        const defenderId = chosen.isPass || chosen.entityId === undefined ? null : chosen.entityId;
        state.continuationStack.push({
          kind: 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK',
          enemyId: topStep.enemyId,
          defendingSeat: topStep.defendingSeat,
          stage: 'REVEAL_SHADOW',
          defenderId,
        });
        if (defenderId !== null) {
          const dEff = getEffectiveCard(state, registry, defenderId);
          if (!dEff.doesNotExhaustToDefend) {
            state.continuationStack.push({
              kind: 'INTENT',
              intent: { type: 'EXHAUST_ENTITY', entityId: defenderId, origin: 'player' },
            });
          }
        }
      } else if (prompt.kind === 'COMBAT_ASSIGN_UNDEFENDED' && chosen.entityId !== undefined) {
        const enemyEff = state.entities[topStep.enemyId]
          ? getEffectiveCard(state, registry, topStep.enemyId)
          : null;
        const dmg = enemyEff?.attack ?? 0;
        if (dmg > 0) {
          state.continuationStack.push({
            kind: 'INTENT',
            intent: {
              type: 'DEAL_DAMAGE',
              targetId: chosen.entityId,
              amount: dmg,
              origin: 'encounter',
            },
          });
        }
      }
      break;
    }

    case 'COMBAT_PLAYER_ATTACK_SEAT_LOOP': {
      if (chosen.isPass || chosen.entityId === undefined) {
        const rest = topStep.remainingSeats.slice(1);
        if (rest.length > 0) {
          state.continuationStack.push({
            kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
            remainingSeats: rest,
            attackedEnemyIdsThisSeat: [],
          });
        }
        break;
      }
      state.continuationStack.push({
        kind: 'COMBAT_DECLARE_ATTACKERS_STEP',
        attackingSeat: prompt.seatId,
        targetEnemyId: chosen.entityId,
        selectedAttackerIds: [],
        remainingSeats: topStep.remainingSeats,
        attackedEnemyIdsThisSeat: topStep.attackedEnemyIdsThisSeat,
      });
      break;
    }

    case 'COMBAT_DECLARE_ATTACKERS_STEP': {
      if (chosen.optionId === 'cancel') {
        state.continuationStack.push({
          kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
          remainingSeats: topStep.remainingSeats,
          attackedEnemyIdsThisSeat: topStep.attackedEnemyIdsThisSeat,
        });
        break;
      }
      if (chosen.optionId === 'launch') {
        state.continuationStack.push({
          kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP',
          remainingSeats: topStep.remainingSeats,
          attackedEnemyIdsThisSeat: [
            ...topStep.attackedEnemyIdsThisSeat,
            topStep.targetEnemyId,
          ],
        });
        state.combatTargetEnemyId = topStep.targetEnemyId;
        let totalAttack = 0;
        const strikeIntents: AtomicIntent[] = [];
        for (const aid of topStep.selectedAttackerIds) {
          const aEff = getEffectiveCard(state, registry, aid);
          totalAttack += aEff.attack;
          if (!aEff.doesNotExhaustToAttack) {
            strikeIntents.push({ type: 'EXHAUST_ENTITY', entityId: aid, origin: 'player' });
          }
        }
        const enemyEff = getEffectiveCard(state, registry, topStep.targetEnemyId);
        state.combatTargetEnemyId = null;

        const dmg = Math.max(0, totalAttack - enemyEff.defense);
        if (dmg > 0) {
          strikeIntents.push({
            type: 'DEAL_DAMAGE',
            targetId: topStep.targetEnemyId,
            amount: dmg,
            origin: 'player',
          });
        }
        enqueueIntents(state, strikeIntents);
        break;
      }
      if (chosen.entityId !== undefined) {
        state.continuationStack.push({
          kind: 'COMBAT_DECLARE_ATTACKERS_STEP',
          attackingSeat: topStep.attackingSeat,
          targetEnemyId: topStep.targetEnemyId,
          selectedAttackerIds: [...topStep.selectedAttackerIds, chosen.entityId],
          remainingSeats: topStep.remainingSeats,
          attackedEnemyIdsThisSeat: topStep.attackedEnemyIdsThisSeat,
        });
      }
      break;
    }

    default: {
      // Other steps are non-prompt frames
      void getActiveQuestEntityId;
      break;
    }
  }

  return drainPipeline(state, registry);
}
