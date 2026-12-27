// Engine V2 — Modular Step-Queue Phase Scheduler, Dry-Run Legality Simulator, & Event-Sourcing Replayer

import {
  calculateCommittedQuestTotal,
  calculateStagingThreat,
  getActiveQuestEntityId,
  getActiveSeatsClockwise,
  getEffectiveCard,
  isSeatRestricted,
} from './layers';
import {
  checkTier1CannotAndImmune,
  clearLastingEffectsByDuration,
  drainPipeline,
  enqueueIntents,
  spendSeatSphereResources,
  submitPromptDecision,
  totalAvailableResourcesForSphere,
} from './pipeline';
import {
  CardRegistryView,
  cloneGameState,
  CreateGameConfig,
  createGameState,
  isEntityInPlay,
} from './state';
import {
  assertNever,
  AtomicIntent,
  EntityId,
  FrameworkStepOp,
  GameState,
  PendingPrompt,
  PhaseStepItem,
  PlayerDecision,
  ScenarioDefinition,
  SeatId,
} from './types';

/** Builds the standard 7-phase Step Queue for one round, applying any scenario-specific `stepInjections`. */
export function buildRoundStepQueue(scenario?: ScenarioDefinition): PhaseStepItem[] {
  const base: PhaseStepItem[] = [
    { stepId: 'res-collect', phase: 'Resource', kind: 'FRAMEWORK', op: 'RESOURCE_COLLECT_AND_DRAW' },
    { stepId: 'res-win', phase: 'Resource', kind: 'ACTION_WINDOW', windowId: 'RESOURCE_END' },

    { stepId: 'plan-main', phase: 'Planning', kind: 'FRAMEWORK', op: 'PLANNING_MAIN' },
    { stepId: 'plan-win', phase: 'Planning', kind: 'ACTION_WINDOW', windowId: 'PLANNING_END' },

    { stepId: 'quest-pre-win', phase: 'Quest', kind: 'ACTION_WINDOW', windowId: 'QUEST_BEFORE_COMMIT' },
    { stepId: 'quest-commit', phase: 'Quest', kind: 'FRAMEWORK', op: 'QUEST_COMMIT_CHARACTERS' },
    { stepId: 'quest-post-commit-win', phase: 'Quest', kind: 'ACTION_WINDOW', windowId: 'QUEST_BEFORE_STAGING' },
    { stepId: 'quest-staging', phase: 'Quest', kind: 'FRAMEWORK', op: 'QUEST_STAGING_REVEAL' },
    { stepId: 'quest-pre-res-win', phase: 'Quest', kind: 'ACTION_WINDOW', windowId: 'QUEST_BEFORE_RESOLUTION' },
    { stepId: 'quest-resolve', phase: 'Quest', kind: 'FRAMEWORK', op: 'QUEST_RESOLVE_PROGRESS' },
    { stepId: 'quest-end-win', phase: 'Quest', kind: 'ACTION_WINDOW', windowId: 'QUEST_END' },

    { stepId: 'travel-choose', phase: 'Travel', kind: 'FRAMEWORK', op: 'TRAVEL_CHOOSE_LOCATION' },
    { stepId: 'travel-win', phase: 'Travel', kind: 'ACTION_WINDOW', windowId: 'TRAVEL_END' },

    { stepId: 'enc-opt', phase: 'Encounter', kind: 'FRAMEWORK', op: 'ENCOUNTER_OPTIONAL_ENGAGE' },
    { stepId: 'enc-opt-win', phase: 'Encounter', kind: 'ACTION_WINDOW', windowId: 'ENCOUNTER_AFTER_OPTIONAL' },
    { stepId: 'enc-checks', phase: 'Encounter', kind: 'FRAMEWORK', op: 'ENCOUNTER_ENGAGEMENT_CHECKS' },
    { stepId: 'enc-end-win', phase: 'Encounter', kind: 'ACTION_WINDOW', windowId: 'ENCOUNTER_END' },

    { stepId: 'cmb-shadows', phase: 'Combat', kind: 'FRAMEWORK', op: 'COMBAT_DEAL_SHADOW_CARDS' },
    { stepId: 'cmb-enemy-atk', phase: 'Combat', kind: 'FRAMEWORK', op: 'COMBAT_RESOLVE_ENEMY_ATTACKS' },
    { stepId: 'cmb-player-atk', phase: 'Combat', kind: 'FRAMEWORK', op: 'COMBAT_RESOLVE_PLAYER_ATTACKS' },
    { stepId: 'cmb-end-win', phase: 'Combat', kind: 'ACTION_WINDOW', windowId: 'COMBAT_END' },

    { stepId: 'ref-ready', phase: 'Refresh', kind: 'FRAMEWORK', op: 'REFRESH_READY_AND_THREAT' },
    { stepId: 'ref-pass-fp', phase: 'Refresh', kind: 'FRAMEWORK', op: 'REFRESH_PASS_FIRST_PLAYER' },
    { stepId: 'ref-win', phase: 'Refresh', kind: 'ACTION_WINDOW', windowId: 'REFRESH_END' },
    { stepId: 'ref-barrier', phase: 'Refresh', kind: 'FRAMEWORK', op: 'REFRESH_END_ROUND_BARRIER' },
  ];

  if (!scenario?.stepInjections || scenario.stepInjections.length === 0) {
    return base;
  }

  const out: PhaseStepItem[] = [];
  for (const item of base) {
    if (item.kind === 'FRAMEWORK') {
      for (const inj of scenario.stepInjections) {
        if (inj.position === 'BEFORE' && inj.anchorOp === item.op) {
          out.push(inj.step);
        }
      }
    }
    out.push(item);
    if (item.kind === 'FRAMEWORK') {
      for (const inj of scenario.stepInjections) {
        if (inj.position === 'AFTER' && inj.anchorOp === item.op) {
          out.push(inj.step);
        }
      }
    }
  }
  return out;
}

function executeFrameworkOp(
  state: GameState,
  registry: CardRegistryView,
  op: FrameworkStepOp
): void {
  const activeSeats = getActiveSeatsClockwise(state, state.firstPlayer);

  switch (op) {
    case 'RESOURCE_COLLECT_AND_DRAW': {
      const intents: AtomicIntent[] = [];
      for (const sid of activeSeats) {
        const seat = state.seats[sid];
        if (!seat) continue;
        for (const eid of seat.zones.PlayArea) {
          const eff = getEffectiveCard(state, registry, eid);
          if (eff.gainsResourceInResourcePhase) {
            intents.push({
              type: 'ADD_RESOURCES',
              entityId: eid,
              amount: 1,
              origin: 'framework',
            });
          }
        }
        intents.push({
          type: 'DRAW_CARDS',
          seat: sid,
          count: 1,
          origin: 'framework',
        });
      }
      enqueueIntents(state, intents);
      break;
    }

    case 'PLANNING_MAIN':
    case 'QUEST_COMMIT_CHARACTERS':
    case 'TRAVEL_CHOOSE_LOCATION':
    case 'ENCOUNTER_OPTIONAL_ENGAGE':
    case 'COMBAT_DEAL_SHADOW_CARDS':
    case 'COMBAT_RESOLVE_ENEMY_ATTACKS':
    case 'COMBAT_RESOLVE_PLAYER_ATTACKS': {
      // Framework hooks ready for interactive selection prompts & scenario overrides
      break;
    }

    case 'QUEST_STAGING_REVEAL': {
      const intents: AtomicIntent[] = activeSeats.map((sid) => ({
        type: 'REVEAL_ENCOUNTER',
        seat: sid,
        origin: 'framework',
      }));
      enqueueIntents(state, intents);
      break;
    }

    case 'QUEST_RESOLVE_PROGRESS': {
      const totalPower = calculateCommittedQuestTotal(state, registry);
      const totalThreat = calculateStagingThreat(state, registry);
      const diff = totalPower - totalThreat;
      const intents: AtomicIntent[] = [];

      if (diff > 0) {
        let remaining = diff;
        const activeLocId = state.sharedZones.ActiveLocation[0];
        if (activeLocId !== undefined) {
          const locEnt = state.entities[activeLocId];
          const locEff = getEffectiveCard(state, registry, activeLocId);
          const needed = Math.max(0, locEff.questPoints - (locEnt?.progress ?? 0));
          const toLoc = Math.min(remaining, needed);
          if (toLoc > 0) {
            intents.push({
              type: 'PLACE_PROGRESS',
              targetId: activeLocId,
              amount: toLoc,
              origin: 'framework',
            });
            remaining -= toLoc;
          }
        }
        if (remaining > 0) {
          const questTargetId = getActiveQuestEntityId(state);
          if (questTargetId !== null) {
            intents.push({
              type: 'PLACE_PROGRESS',
              targetId: questTargetId,
              amount: remaining,
              origin: 'framework',
            });
          }
        }
      } else if (diff < 0) {
        const penalty = -diff;
        for (const sid of activeSeats) {
          intents.push({
            type: 'CHANGE_THREAT',
            seat: sid,
            delta: penalty,
            origin: 'framework',
          });
        }
      }

      // Uncommit all questing characters at end of quest resolution
      for (const ent of Object.values(state.entities)) {
        if (ent.committedToQuest) ent.committedToQuest = false;
      }
      clearLastingEffectsByDuration(state, 'EndOfQuest');
      enqueueIntents(state, intents);
      break;
    }

    case 'ENCOUNTER_ENGAGEMENT_CHECKS': {
      const intents: AtomicIntent[] = [];
      for (const sid of activeSeats) {
        const seat = state.seats[sid];
        if (!seat) continue;
        const candidateId = state.sharedZones.StagingArea.find((eid) => {
          const eff = getEffectiveCard(state, registry, eid);
          return (
            (eff.effectiveType === 'Enemy' || eff.effectiveType === 'Ship-Enemy') &&
            !eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA') &&
            seat.threat >= eff.engagementCost
          );
        });
        if (candidateId !== undefined) {
          intents.push({
            type: 'ENGAGE_ENEMY',
            enemyId: candidateId,
            seat: sid,
            origin: 'framework',
          });
        }
      }
      enqueueIntents(state, intents);
      break;
    }

    case 'REFRESH_READY_AND_THREAT': {
      clearLastingEffectsByDuration(state, 'EndOfCombat');
      const intents: AtomicIntent[] = [];
      for (const ent of Object.values(state.entities)) {
        if (isEntityInPlay(ent) && ent.exhausted) {
          intents.push({
            type: 'READY_ENTITY',
            entityId: ent.entityId,
            origin: 'framework',
          });
        }
      }
      for (const sid of activeSeats) {
        intents.push({
          type: 'CHANGE_THREAT',
          seat: sid,
          delta: 1,
          origin: 'framework',
        });
      }
      intents.push({
        type: 'TICK_TIME_COUNTERS',
        origin: 'framework',
      });
      enqueueIntents(state, intents);
      break;
    }

    case 'REFRESH_PASS_FIRST_PLAYER': {
      const clockwise = getActiveSeatsClockwise(state, state.firstPlayer);
      if (clockwise.length > 1) {
        state.firstPlayer = clockwise[1]!;
      }
      clearLastingEffectsByDuration(state, 'EndOfRound');
      break;
    }

    case 'REFRESH_END_ROUND_BARRIER': {
      state.atRoundEndBarrier = true;
      break;
    }

    default:
      assertNever(op);
  }
}

/**
 * Advances the modular Step-Queue Scheduler on `state` until:
 * - A `PendingPrompt` awaits a player's decision,
 * - `state.atRoundEndBarrier === true` (if `stopAtRoundBarrier === true`, e.g. Epic Dual-Table sync), or
 * - `state.outcome !== null` (`WIN` or `LOSS`).
 */
export function advanceGame(
  state: GameState,
  registry: CardRegistryView,
  options?: {
    readonly scenario?: ScenarioDefinition;
    readonly stopAtRoundBarrier?: boolean;
  }
): PendingPrompt | null {
  const stopAtBarrier = options?.stopAtRoundBarrier ?? false;

  let prompt = drainPipeline(state, registry);
  if (prompt !== null || state.outcome !== null) return prompt;

  while (state.outcome === null) {
    if (state.atRoundEndBarrier) {
      if (stopAtBarrier) return null;
      state.atRoundEndBarrier = false;
      state.round += 1;
    }

    if (state.stepQueue.length === 0) {
      state.stepQueue = buildRoundStepQueue(options?.scenario);
    }

    const nextStep = state.stepQueue.shift();
    if (!nextStep) break;

    if (state.phase !== nextStep.phase) {
      clearLastingEffectsByDuration(state, 'EndOfPhase');
      state.phase = nextStep.phase;
    }

    if (nextStep.kind === 'FRAMEWORK') {
      executeFrameworkOp(state, registry, nextStep.op);
    } else if (nextStep.kind === 'ACTION_WINDOW') {
      if (!state.actionWindowsForbidden) {
        state.continuationStack.push({
          kind: 'ACTION_WINDOW_LOOP',
          windowId: nextStep.windowId,
          nextSeat: state.firstPlayer,
          consecutivePasses: 0,
        });
      }
    } else if (nextStep.kind === 'CUSTOM_HOOK') {
      const hookFn = options?.scenario?.customHooks?.[nextStep.hookId];
      if (hookFn) {
        const steps = hookFn(state);
        for (let i = steps.length - 1; i >= 0; i--) {
          const st = steps[i];
          if (st !== undefined) state.continuationStack.push(st);
        }
      }
    } else {
      assertNever(nextStep);
    }

    prompt = drainPipeline(state, registry);
    if (prompt !== null) return prompt;
  }

  return null;
}

/**
 * Dry-Run Legality Simulator: clones `state` without mutating the live table or PRNG,
 * and verifies whether `seatId` can legally play `handEntityId` (optionally onto `targetEntityId`).
 */
export function dryRunCanPlayCard(
  state: GameState,
  registry: CardRegistryView,
  seatId: SeatId,
  handEntityId: EntityId,
  targetEntityId?: EntityId
): { legal: true } | { legal: false; reason: string } {
  const sim = cloneGameState(state);
  if (isSeatRestricted(sim, registry, seatId, 'CANNOT_PLAY_CARDS')) {
    return { legal: false, reason: 'Seat is restricted from playing cards' };
  }
  const ent = sim.entities[handEntityId];
  if (!ent || ent.zone.scope !== 'seat' || ent.zone.zone !== 'Hand' || ent.zone.seat !== seatId) {
    return { legal: false, reason: 'Card is not in seat hand' };
  }
  const def = registry.getCard(ent.code);
  const eff = getEffectiveCard(sim, registry, handEntityId);
  const avail = totalAvailableResourcesForSphere(sim, registry, seatId, def?.sphere);
  if (avail < eff.resourceCost) {
    return { legal: false, reason: `Insufficient ${def?.sphere ?? 'Neutral'} resources (${avail}/${eff.resourceCost})` };
  }
  if (!spendSeatSphereResources(sim, registry, seatId, def?.sphere, eff.resourceCost)) {
    return { legal: false, reason: 'Failed to pay resource cost in simulation' };
  }

  if (eff.effectiveType === 'Attachment' && !def?.attachesToThreatDial) {
    if (targetEntityId === undefined) {
      return { legal: false, reason: 'Attachment requires a valid host target' };
    }
    const check = checkTier1CannotAndImmune(sim, registry, {
      type: 'ATTACH_ENTITY',
      attachmentId: handEntityId,
      hostId: targetEntityId,
      origin: 'player',
      sourceSeat: seatId,
    });
    if (!check.allowed) return { legal: false, reason: check.reason };
  }

  return { legal: true };
}

/**
 * Deterministic Event-Sourcing Replayer: reconstructs the exact `GameState` from
 * `config` (which includes `seed`) + an array of `PlayerDecision`s.
 */
export function replayGameFromDecisions(
  config: CreateGameConfig,
  registry: CardRegistryView,
  decisions: readonly PlayerDecision[],
  options?: {
    readonly setupCallback?: (state: GameState) => void;
    readonly scenario?: ScenarioDefinition;
    readonly stopAtRoundBarrier?: boolean;
  }
): GameState {
  const state = createGameState(config, registry);
  if (options?.setupCallback) options.setupCallback(state);

  advanceGame(state, registry, {
    scenario: options?.scenario,
    stopAtRoundBarrier: options?.stopAtRoundBarrier,
  });

  for (const d of decisions) {
    submitPromptDecision(state, registry, d);
    advanceGame(state, registry, {
      scenario: options?.scenario,
      stopAtRoundBarrier: options?.stopAtRoundBarrier,
    });
  }
  return state;
}
