// Engine V2 — Four-Tier Event Resolution Pipeline & Full 7-Phase Interactive Continuation Runner
// 100% JSON-serializable `ContinuationStep[]` (zero JS closures, safe across JSON.stringify/parse & structuredClone).

import {
  getActiveQuestEntityId,
  getActiveSeatsClockwise,
  getEffectiveCard,
  isEngagedWith,
  isEntityTextBlanked,
  isSeatRestricted,
} from './layers';
import {
  CardRegistryView,
  getAttachmentsOf,
  getShadowsOf,
  isEntityInPlay,
  moveEntityZoneRaw,
  shuffleInPlace,
} from './state';
import {
  assertNever,
  AtomicIntent,
  CardEntity,
  CardPromptSpec,
  CardTriggerRule,
  CompassHeading,
  ContinuationStep,
  EffectOrigin,
  EntityId,
  GameState,
  PendingPrompt,
  PendingTriggerRef,
  PlayerDecision,
  PromptOption,
  ScriptStep,
  SeatId,
  Sphere,
  TargetFilterIntentKind,
  TriggerTiming,
  ZoneId,
} from './types';

const HEADING_ORDER: readonly CompassHeading[] = [
  'OnCourse',
  'SlightlyOffCourse',
  'OffCourse',
  'BadlyOffCourse',
] as const;

// ============================================================================
// Resource Helpers
// ============================================================================

export function totalAvailableResourcesForSphere(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  sphere: Sphere | undefined
): number {
  const seatObj = state.seats[seat];
  if (!seatObj || seatObj.eliminated) return 0;
  let sum = 0;
  for (const eid of seatObj.zones.PlayArea) {
    const ent = state.entities[eid];
    if (!ent) continue;
    const eff = getEffectiveCard(state, registry, eid);
    if (eff.effectiveType !== 'Hero') continue;
    if (!sphere || sphere === 'Neutral' || eff.spheres.includes(sphere)) {
      sum += ent.resources;
    }
  }
  return sum;
}

export function spendSeatSphereResources(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  sphere: Sphere | undefined,
  amount: number
): boolean {
  if (amount <= 0) return true;
  if (totalAvailableResourcesForSphere(state, registry, seat, sphere) < amount) return false;
  const seatObj = state.seats[seat];
  if (!seatObj) return false;

  let remaining = amount;
  for (const eid of seatObj.zones.PlayArea) {
    if (remaining <= 0) break;
    const ent = state.entities[eid];
    if (!ent || ent.resources <= 0) continue;
    const eff = getEffectiveCard(state, registry, eid);
    if (eff.effectiveType !== 'Hero') continue;
    if (!sphere || sphere === 'Neutral' || eff.spheres.includes(sphere)) {
      const take = Math.min(remaining, ent.resources);
      ent.resources -= take;
      remaining -= take;
    }
  }
  return remaining === 0;
}

// ============================================================================
// TIER 1: 'Cannot' & 'Immune' Gate (Golden Rule: "Cannot" is absolute!)
// ============================================================================

export function checkTier1CannotAndImmune(
  state: GameState,
  registry: CardRegistryView,
  intent: AtomicIntent
): { allowed: true } | { allowed: false; reason: string } {
  const checkTargetImmunity = (targetId: EntityId): string | null => {
    if (!state.entities[targetId]) return `Entity ${targetId} not found`;
    const eff = getEffectiveCard(state, registry, targetId);
    if (intent.origin === 'player' && eff.restrictions.has('IMMUNE_TO_PLAYER_CARD_EFFECTS')) {
      return `${eff.title} is immune to player card effects`;
    }
    if (intent.origin === 'encounter' && eff.restrictions.has('IMMUNE_TO_ENCOUNTER_EFFECTS')) {
      return `${eff.title} is immune to encounter card effects`;
    }
    return null;
  };

  switch (intent.type) {
    case 'DEAL_DAMAGE': {
      if (intent.amount <= 0) return { allowed: false, reason: 'Zero damage' };
      const imm = checkTargetImmunity(intent.targetId);
      if (imm) return { allowed: false, reason: imm };
      const eff = getEffectiveCard(state, registry, intent.targetId);
      if (eff.restrictions.has('CANNOT_TAKE_DAMAGE')) {
        return { allowed: false, reason: `${eff.title} cannot take damage` };
      }
      return { allowed: true };
    }
    case 'HEAL_DAMAGE': {
      if (intent.amount <= 0) return { allowed: false, reason: 'Zero heal' };
      const imm = checkTargetImmunity(intent.targetId);
      if (imm) return { allowed: false, reason: imm };
      const ent = state.entities[intent.targetId];
      if (!ent || ent.damage <= 0) return { allowed: false, reason: 'Target has no damage' };
      const eff = getEffectiveCard(state, registry, intent.targetId);
      if (eff.restrictions.has('CANNOT_HEAL')) {
        return { allowed: false, reason: `${eff.title} cannot be healed` };
      }
      return { allowed: true };
    }
    case 'PLACE_PROGRESS': {
      if (intent.amount <= 0) return { allowed: false, reason: 'Zero progress' };
      const imm = checkTargetImmunity(intent.targetId);
      if (imm) return { allowed: false, reason: imm };
      return { allowed: true };
    }
    case 'CHANGE_THREAT': {
      if (intent.delta === 0) return { allowed: false, reason: 'Zero threat delta' };
      const seat = state.seats[intent.seat];
      if (!seat || seat.eliminated) return { allowed: false, reason: 'Seat eliminated' };
      if (
        intent.delta < 0 &&
        isSeatRestricted(state, registry, intent.seat, 'CANNOT_REDUCE_THREAT')
      ) {
        return { allowed: false, reason: `Seat ${intent.seat} cannot reduce threat` };
      }
      return { allowed: true };
    }
    case 'ELIMINATE_SEAT': {
      const seat = state.seats[intent.seat];
      if (!seat || seat.eliminated) return { allowed: false, reason: 'Seat already eliminated' };
      return { allowed: true };
    }
    case 'DEFEAT_ALL':
    case 'WIN_ALL': {
      if (state.outcome !== null) return { allowed: false, reason: 'Game already ended' };
      return { allowed: true };
    }
    case 'MOVE_ENTITY': {
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      const ent = state.entities[intent.entityId];
      if (!ent) return { allowed: false, reason: 'Entity missing' };
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (
        ent.zone.scope === 'shared' &&
        ent.zone.zone === 'StagingArea' &&
        !(intent.to.scope === 'shared' && intent.to.zone === 'StagingArea') &&
        eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA')
      ) {
        return { allowed: false, reason: `${eff.title} cannot leave the staging area` };
      }
      if (
        eff.restrictions.has('CANNOT_BE_DESTROYED') &&
        ((intent.to.scope === 'shared' && intent.to.zone === 'EncounterDiscard') ||
          (intent.to.scope === 'seat' &&
            (intent.to.zone === 'DeadPile' || intent.to.zone === 'PlayerDiscard'))) &&
        isEntityInPlay(ent)
      ) {
        return { allowed: false, reason: `${eff.title} cannot be destroyed` };
      }
      return { allowed: true };
    }
    case 'ATTACH_ENTITY': {
      const imm = checkTargetImmunity(intent.hostId);
      if (imm) return { allowed: false, reason: imm };
      const hostEff = getEffectiveCard(state, registry, intent.hostId);
      const attEff = getEffectiveCard(state, registry, intent.attachmentId);
      if (hostEff.restrictions.has('CANNOT_HAVE_ATTACHMENTS')) {
        return { allowed: false, reason: `${hostEff.title} cannot have attachments` };
      }
      if (
        attEff.keywords.includes('Restricted') &&
        hostEff.restrictions.has('CANNOT_HAVE_RESTRICTED_ATTACHMENTS')
      ) {
        return { allowed: false, reason: `${hostEff.title} cannot have restricted attachments` };
      }
      const attDef = registry.getCard(attEff.code);
      const attEnt = state.entities[intent.attachmentId];
      if (attDef?.canAttachTo && attEnt && !attDef.canAttachTo(state, attEnt, hostEff)) {
        return { allowed: false, reason: `${attEff.title} cannot attach to ${hostEff.title}` };
      }
      return { allowed: true };
    }
    case 'ATTACH_TO_DIAL': {
      const seat = state.seats[intent.seat];
      if (!seat || seat.eliminated) return { allowed: false, reason: 'Seat eliminated' };
      return { allowed: true };
    }
    case 'READY_ENTITY': {
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      const ent = state.entities[intent.entityId];
      if (!ent || !ent.exhausted) return { allowed: false, reason: 'Entity already ready' };
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (eff.restrictions.has('CANNOT_READY')) {
        return { allowed: false, reason: `${eff.title} cannot ready` };
      }
      return { allowed: true };
    }
    case 'EXHAUST_ENTITY': {
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      const ent = state.entities[intent.entityId];
      if (!ent || ent.exhausted) return { allowed: false, reason: 'Entity already exhausted' };
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (eff.restrictions.has('CANNOT_EXHAUST')) {
        return { allowed: false, reason: `${eff.title} cannot exhaust` };
      }
      return { allowed: true };
    }
    case 'ADD_RESOURCES': {
      if (intent.amount <= 0) return { allowed: false, reason: 'Zero resources' };
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (eff.restrictions.has('CANNOT_GAIN_RESOURCES')) {
        return { allowed: false, reason: `${eff.title} cannot gain resources` };
      }
      return { allowed: true };
    }
    case 'SPEND_RESOURCES': {
      const ent = state.entities[intent.entityId];
      if (!ent || ent.resources < intent.amount) {
        return { allowed: false, reason: 'Insufficient resources' };
      }
      return { allowed: true };
    }
    case 'DRAW_CARDS': {
      if (intent.count <= 0) return { allowed: false, reason: 'Zero draw' };
      if (isSeatRestricted(state, registry, intent.seat, 'CANNOT_DRAW_CARDS')) {
        return { allowed: false, reason: `Seat ${intent.seat} cannot draw cards` };
      }
      return { allowed: true };
    }
    case 'DISCARD_CARD': {
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      return { allowed: true };
    }
    case 'ENGAGE_ENEMY': {
      const imm = checkTargetImmunity(intent.enemyId);
      if (imm) return { allowed: false, reason: imm };
      const ent = state.entities[intent.enemyId];
      if (!ent) return { allowed: false, reason: 'Enemy missing' };
      const eff = getEffectiveCard(state, registry, intent.enemyId);
      if (
        ent.zone.scope === 'shared' &&
        ent.zone.zone === 'StagingArea' &&
        eff.restrictions.has('CANNOT_LEAVE_STAGING_AREA')
      ) {
        return { allowed: false, reason: `${eff.title} cannot leave the staging area` };
      }
      return { allowed: true };
    }
    case 'COMMIT_CHARACTER': {
      const imm = checkTargetImmunity(intent.entityId);
      if (imm) return { allowed: false, reason: imm };
      const eff = getEffectiveCard(state, registry, intent.entityId);
      if (eff.restrictions.has('CANNOT_COMMIT_TO_QUEST')) {
        return { allowed: false, reason: `${eff.title} cannot commit to a quest` };
      }
      return { allowed: true };
    }
    case 'REVEAL_ENCOUNTER':
    case 'WHEN_REVEALED_EFFECT':
    case 'SHIFT_HEADING':
    case 'PERFORM_SAILING_TEST':
    case 'TICK_TIME_COUNTERS':
    case 'APPLY_LASTING_EFFECT':
      return { allowed: true };
    default:
      return assertNever(intent);
  }
}

/** Filters candidate target IDs against Tier 1 `Cannot` & `Immune` for `PROMPT_TARGETS`. */
function isTargetCandidateLegal(
  state: GameState,
  registry: CardRegistryView,
  sourceEntityId: EntityId,
  seat: SeatId,
  candidateId: EntityId,
  filterKind: TargetFilterIntentKind = 'ANY',
  origin: EffectOrigin = 'player'
): boolean {
  const ent = state.entities[candidateId];
  if (!ent) return false;
  const eff = getEffectiveCard(state, registry, candidateId);
  if (origin === 'player' && eff.restrictions.has('IMMUNE_TO_PLAYER_CARD_EFFECTS')) return false;
  if (origin === 'encounter' && eff.restrictions.has('IMMUNE_TO_ENCOUNTER_EFFECTS')) return false;

  switch (filterKind) {
    case 'DEAL_DAMAGE':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'DEAL_DAMAGE',
        targetId: candidateId,
        amount: 1,
        origin,
      }).allowed;
    case 'HEAL_DAMAGE':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'HEAL_DAMAGE',
        targetId: candidateId,
        amount: 1,
        origin,
      }).allowed;
    case 'PLACE_PROGRESS':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'PLACE_PROGRESS',
        targetId: candidateId,
        amount: 1,
        origin,
      }).allowed;
    case 'READY_ENTITY':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'READY_ENTITY',
        entityId: candidateId,
        origin,
      }).allowed;
    case 'EXHAUST_ENTITY':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'EXHAUST_ENTITY',
        entityId: candidateId,
        origin,
      }).allowed;
    case 'ATTACH_ENTITY':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'ATTACH_ENTITY',
        attachmentId: sourceEntityId,
        hostId: candidateId,
        origin,
        sourceSeat: seat,
      }).allowed;
    case 'ENGAGE_ENEMY':
      return checkTier1CannotAndImmune(state, registry, {
        type: 'ENGAGE_ENEMY',
        enemyId: candidateId,
        seat,
        origin,
      }).allowed;
    case 'ANY':
      return true;
    default:
      return assertNever(filterKind);
  }
}

// ============================================================================
// TIER 2: Cancel Interrupts & Replacement Effects ('instead')
// ============================================================================

export function findMatchingTriggers(
  state: GameState,
  registry: CardRegistryView,
  kind: 'Forced' | 'Response',
  timing: TriggerTiming,
  event: AtomicIntent
): PendingTriggerRef[] {
  const orderedSeats =
    state.perilSeat !== null && kind === 'Response'
      ? [state.perilSeat]
      : getActiveSeatsClockwise(state, state.firstPlayer);

  const results: PendingTriggerRef[] = [];

  const canEntityTriggerInZone = (ent: CardEntity, rule: CardTriggerRule): boolean => {
    const allowed = rule.activeZones;
    if (!allowed || allowed.length === 0) {
      return isEntityInPlay(ent);
    }
    if (ent.zone.scope === 'attached') return allowed.includes('Attached') || isEntityInPlay(ent);
    if (ent.zone.scope === 'shared') return allowed.includes(ent.zone.zone);
    if (ent.zone.scope === 'seat') return allowed.includes(ent.zone.zone);
    return false;
  };

  const allEntities = Object.values(state.entities);

  if (kind === 'Forced') {
    for (const ent of allEntities) {
      const def = registry.getCard(ent.code);
      if (!def?.triggers) continue;
      if (isEntityInPlay(ent) && isEntityTextBlanked(state, registry, ent.entityId)) continue;
      for (const rule of def.triggers) {
        if (rule.kind !== 'Forced' || rule.timing !== timing) continue;
        if (!canEntityTriggerInZone(ent, rule)) continue;
        const seat = ent.controller ?? state.firstPlayer;
        if (rule.condition({ state, registry, self: ent, seat, event })) {
          results.push({
            sourceEntityId: ent.entityId,
            sourceCode: ent.code,
            triggerId: rule.id,
            label: `${def.title} (Forced)`,
            seat,
          });
        }
      }
    }
    return results;
  }

  for (const seat of orderedSeats) {
    if (
      timing === 'WHEN_REVEALED_EFFECT_WOULD_RESOLVE' &&
      (event.uncancelable ||
        isSeatRestricted(state, registry, seat, 'CANNOT_CANCEL_ENCOUNTER_EFFECTS'))
    ) {
      continue;
    }
    for (const ent of allEntities) {
      const entSeat = ent.controller ?? ent.owner;
      if (entSeat !== seat) continue;
      const def = registry.getCard(ent.code);
      if (!def?.triggers) continue;
      if (isEntityInPlay(ent) && isEntityTextBlanked(state, registry, ent.entityId)) continue;

      for (const rule of def.triggers) {
        if (rule.kind !== 'Response' || rule.timing !== timing) continue;
        if (!canEntityTriggerInZone(ent, rule)) continue;

        const cost = rule.resourceCost ?? def.resourceCost ?? 0;
        const needsPay =
          rule.resourceCost !== undefined ||
          (ent.zone.scope === 'seat' && ent.zone.zone === 'Hand');
        if (needsPay && cost > 0) {
          if (totalAvailableResourcesForSphere(state, registry, seat, def.sphere) < cost) {
            continue;
          }
        }

        if (rule.condition({ state, registry, self: ent, seat, event })) {
          results.push({
            sourceEntityId: ent.entityId,
            sourceCode: ent.code,
            triggerId: rule.id,
            label: `${def.title} (Response)`,
            seat,
            costResourceAmount: needsPay ? cost : 0,
            discardSelfFromHand:
              rule.discardSelfFromHand ??
              (ent.zone.scope === 'seat' && ent.zone.zone === 'Hand' && def.type === 'Event'),
          });
        }
      }
    }
  }

  return results;
}

function checkTier2Replacement(
  state: GameState,
  registry: CardRegistryView,
  intent: AtomicIntent
): readonly ScriptStep[] | null {
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    const def = registry.getCard(ent.code);
    if (!def?.replacements) continue;
    if (isEntityTextBlanked(state, registry, ent.entityId)) continue;

    for (const rep of def.replacements) {
      if (rep.matches({ state, registry, self: ent, intent })) {
        return rep.replace({ state, registry, self: ent, intent });
      }
    }
  }
  return null;
}

// ============================================================================
// TIER 3: Atomic State Mutation + Constant Checks + 'Forced:' Queue
// ============================================================================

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

function executeTier3AtomicMutation(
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

// ============================================================================
// Interactive Framework Phase Helpers (Planning, Quest, Travel, Engage, Combat)
// ============================================================================

function isUniqueTitleAlreadyInPlay(
  state: GameState,
  registry: CardRegistryView,
  title: string,
  isUnique: boolean
): boolean {
  if (!isUnique) return false;
  return Object.values(state.entities).some((e) => {
    if (!isEntityInPlay(e)) return false;
    return getEffectiveCard(state, registry, e.entityId).title === title;
  });
}

export function findValidAttachmentHosts(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  attachmentId: EntityId
): EntityId[] {
  const hosts: EntityId[] = [];
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    if (ent.zone.scope === 'attached') continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    // Default attachment rule if no explicit `canAttachTo`: attaches to Heroes/Allies/Locations/Enemies
    const attDef = registry.getCard(state.entities[attachmentId]?.code ?? '');
    if (!attDef?.canAttachTo) {
      if (
        eff.effectiveType !== 'Hero' &&
        eff.effectiveType !== 'Ally' &&
        eff.effectiveType !== 'Objective-Ally'
      ) {
        continue;
      }
    }
    const ok = checkTier1CannotAndImmune(state, registry, {
      type: 'ATTACH_ENTITY',
      attachmentId,
      hostId: ent.entityId,
      origin: 'player',
      sourceSeat: seat,
    });
    if (ok.allowed) hosts.push(ent.entityId);
  }
  return hosts;
}

export function findPlayableHandCardsInPlanning(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId
): EntityId[] {
  if (isSeatRestricted(state, registry, seat, 'CANNOT_PLAY_CARDS')) return [];
  const seatObj = state.seats[seat];
  if (!seatObj || seatObj.eliminated) return [];

  const playable: EntityId[] = [];
  for (const hid of seatObj.zones.Hand) {
    const ent = state.entities[hid];
    if (!ent) continue;
    const def = registry.getCard(ent.code);
    const eff = getEffectiveCard(state, registry, hid);

    const isPlanningCard =
      eff.effectiveType === 'Ally' ||
      eff.effectiveType === 'Attachment' ||
      eff.effectiveType === 'Player Side Quest' ||
      eff.effectiveType === 'Treasure' ||
      (eff.effectiveType === 'Event' && Boolean(def?.onPlay));
    if (!isPlanningCard) continue;

    if (isUniqueTitleAlreadyInPlay(state, registry, eff.title, eff.isUnique)) continue;

    const avail = totalAvailableResourcesForSphere(state, registry, seat, def?.sphere);
    if (avail < eff.resourceCost) continue;

    if (eff.effectiveType === 'Attachment' && !def?.attachesToThreatDial) {
      if (findValidAttachmentHosts(state, registry, seat, hid).length === 0) continue;
    }

    playable.push(hid);
  }
  return playable;
}

function getSeatMaxOptionalEngagements(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId
): number {
  const seatObj = state.seats[seat];
  if (!seatObj || seatObj.eliminated) return 0;
  let maxOpt = 1;
  for (const eid of seatObj.zones.PlayArea) {
    const ent = state.entities[eid];
    if (!ent || isEntityTextBlanked(state, registry, eid)) continue;
    const def = registry.getCard(ent.code);
    if (def?.maxOptionalEngagements && def.maxOptionalEngagements > maxOpt) {
      maxOpt = def.maxOptionalEngagements;
    }
  }
  return maxOpt;
}

function findLegalDefendersForAttack(
  state: GameState,
  registry: CardRegistryView,
  defendingSeat: SeatId
): EntityId[] {
  const defenders: EntityId[] = [];
  for (const sid of getActiveSeatsClockwise(state, defendingSeat)) {
    const seatObj = state.seats[sid];
    if (!seatObj) continue;
    for (const eid of seatObj.zones.PlayArea) {
      const ent = state.entities[eid];
      if (!ent || ent.exhausted) continue;
      const eff = getEffectiveCard(state, registry, eid);
      const isChar =
        eff.effectiveType === 'Hero' ||
        eff.effectiveType === 'Ally' ||
        eff.effectiveType === 'Objective-Ally';
      if (!isChar) continue;
      if (eff.restrictions.has('CANNOT_DEFEND')) continue;
      if (!eff.doesNotExhaustToDefend && eff.restrictions.has('CANNOT_EXHAUST')) continue;
      if (sid !== defendingSeat && !eff.keywords.includes('Sentinel')) continue;
      defenders.push(eid);
    }
  }
  return defenders;
}

function findLegalAttackersForTarget(
  state: GameState,
  registry: CardRegistryView,
  attackingSeat: SeatId,
  targetEnemyId: EntityId
): EntityId[] {
  const locallyEngaged = isEngagedWith(state, registry, targetEnemyId, attackingSeat);
  const attackers: EntityId[] = [];

  for (const sid of getActiveSeatsClockwise(state, attackingSeat)) {
    const seatObj = state.seats[sid];
    if (!seatObj) continue;
    for (const eid of seatObj.zones.PlayArea) {
      const ent = state.entities[eid];
      if (!ent || ent.exhausted) continue;
      const eff = getEffectiveCard(state, registry, eid);
      const isChar =
        eff.effectiveType === 'Hero' ||
        eff.effectiveType === 'Ally' ||
        eff.effectiveType === 'Objective-Ally';
      if (!isChar) continue;
      if (eff.restrictions.has('CANNOT_ATTACK')) continue;
      if (!eff.doesNotExhaustToAttack && eff.restrictions.has('CANNOT_EXHAUST')) continue;

      if (sid === attackingSeat) {
        if (locallyEngaged || eff.keywords.includes('Ranged')) {
          attackers.push(eid);
        }
      } else if (eff.keywords.includes('Ranged')) {
        // Teammates with Ranged may join the attack!
        attackers.push(eid);
      }
    }
  }
  return attackers;
}

function findAttackableEnemiesForSeat(
  state: GameState,
  registry: CardRegistryView,
  attackingSeat: SeatId,
  alreadyAttacked: readonly EntityId[]
): EntityId[] {
  const hasOwnReadyAttackerForLocal = (
    state.seats[attackingSeat]?.zones.PlayArea ?? []
  ).some((eid) => {
    const ent = state.entities[eid];
    if (!ent || ent.exhausted) return false;
    const eff = getEffectiveCard(state, registry, eid);
    return (
      (eff.effectiveType === 'Hero' ||
        eff.effectiveType === 'Ally' ||
        eff.effectiveType === 'Objective-Ally') &&
      !eff.restrictions.has('CANNOT_ATTACK') &&
      (eff.doesNotExhaustToAttack || !eff.restrictions.has('CANNOT_EXHAUST'))
    );
  });

  const hasOwnReadyRanged = (state.seats[attackingSeat]?.zones.PlayArea ?? []).some((eid) => {
    const ent = state.entities[eid];
    if (!ent || ent.exhausted) return false;
    const eff = getEffectiveCard(state, registry, eid);
    return (
      (eff.effectiveType === 'Hero' ||
        eff.effectiveType === 'Ally' ||
        eff.effectiveType === 'Objective-Ally') &&
      eff.keywords.includes('Ranged') &&
      !eff.restrictions.has('CANNOT_ATTACK') &&
      (eff.doesNotExhaustToAttack || !eff.restrictions.has('CANNOT_EXHAUST'))
    );
  });

  const out: EntityId[] = [];
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent) || alreadyAttacked.includes(ent.entityId)) continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    if (eff.effectiveType !== 'Enemy' && eff.effectiveType !== 'Ship-Enemy') continue;

    if (isEngagedWith(state, registry, ent.entityId, attackingSeat)) {
      if (
        hasOwnReadyAttackerForLocal ||
        findLegalAttackersForTarget(state, registry, attackingSeat, ent.entityId).length > 0
      ) {
        out.push(ent.entityId);
      }
    } else if (hasOwnReadyRanged) {
      // Enemy engaged with another active seat can be declared by a Ranged attacker!
      const engagedWithSomeone = state.seatOrder.some(
        (sid) => sid !== attackingSeat && isEngagedWith(state, registry, ent.entityId, sid)
      );
      if (engagedWithSomeone) out.push(ent.entityId);
    }
  }
  return out;
}

export function clearLastingEffectsByDuration(
  state: GameState,
  duration: 'EndOfPhase' | 'EndOfQuest' | 'EndOfCombat' | 'EndOfRound'
): void {
  state.lastingEffects = state.lastingEffects.filter((e) => e.duration !== duration);
}

// ============================================================================
// Continuation Stack Runner (Processes Tier 1 -> Tier 2 -> Tier 3 -> Tier 4 & All 7 Phases)
// ============================================================================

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

// ============================================================================
// Serializable Prompt Decision Handler (Event-Sourcing Compatible)
// ============================================================================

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
