// Engine V2 — Four-Tier Event Resolution Pipeline
// Tier 1: 'Cannot' & 'Immune' Gate -> Tier 2: Cancel & Replacement ('instead') ->
// Tier 3: Atomic State Mutation & 'Forced:' Queue (First Player order) ->
// Tier 4: 'Response:' Window (Clockwise from First Player, respecting 'Peril' seat lock)

import {
  getActiveSeatsClockwise,
  getEffectiveCard,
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
  CardTriggerRule,
  CompassHeading,
  ContinuationStep,
  EntityId,
  GameState,
  PendingPrompt,
  PendingTriggerRef,
  PlayerDecision,
  PromptOption,
  SeatId,
  Sphere,
  TriggerTiming,
  ZoneId,
} from './types';

const HEADING_ORDER: readonly CompassHeading[] = [
  'OnCourse',
  'SlightlyOffCourse',
  'OffCourse',
  'BadlyOffCourse',
] as const;

/** Checks if `seat` has enough sphere-matching resources across effective Heroes to pay `cost` for `sphere`. */
export function findPayableHeroForCost(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  sphere: Sphere | undefined,
  cost: number
): EntityId | null {
  if (cost <= 0) return null;
  const seatObj = state.seats[seat];
  if (!seatObj || seatObj.eliminated) return null;

  for (const eid of seatObj.zones.PlayArea) {
    const ent = state.entities[eid];
    if (!ent) continue;
    const eff = getEffectiveCard(state, registry, eid);
    if (eff.effectiveType !== 'Hero') continue;
    const sphereOk =
      !sphere || sphere === 'Neutral' || eff.spheres.includes(sphere);
    if (sphereOk && ent.resources >= cost) {
      return eid;
    }
  }
  return null;
}

/** Checks total sphere-matching resources across all effective Heroes of `seat`. */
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

/** Spends `amount` resources across effective Heroes of `seat` matching `sphere`. */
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

  // First check seat-controlled entities in clockwise player order, then shared encounter entities for Forced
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
        if (rule.condition({ state, self: ent, seat, event })) {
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

  // Response triggers: strictly ordered clockwise from First Player (or Peril-locked seat!)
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

        if (rule.condition({ state, self: ent, seat, event })) {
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
): readonly AtomicIntent[] | null {
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    const def = registry.getCard(ent.code);
    if (!def?.replacements) continue;
    if (isEntityTextBlanked(state, registry, ent.entityId)) continue;

    for (const rep of def.replacements) {
      if (rep.matches({ state, self: ent, intent })) {
        return rep.replace({ state, self: ent, intent });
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

function discardZoneForEntity(state: GameState, registry: CardRegistryView, entityId: EntityId): ZoneId {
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
      if (eff.hitPoints > 0 && eff.remainingHitPoints <= 0 && !eff.restrictions.has('CANNOT_BE_DESTROYED')) {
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
              intent: { type: 'WIN_ALL', reason: `Tahap misi terakhir (${eff.title}) tuntas!`, origin: 'framework' },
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
      // Snapshot Layer 1 text-blanking BEFORE moving so *The Company Divided* + *The One Ring* works!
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

      // Cascade attachments & shadows when leaving play!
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

      moveEntityZoneRaw(state, ent.entityId, intent.to);

      if (wasInPlay && !willStayInPlay) {
        const def = registry.getCard(ent.code);
        if (def?.onMovedFromPlayCheck) {
          const checkIntents = def.onMovedFromPlayCheck(state, ent, wasBlanked, intent.to);
          for (const ci of checkIntents) {
            followUps.push({ kind: 'INTENT', intent: ci });
          }
        }
        // Check if seat lost all effective Heroes (honors *Sword-thain*!)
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

      // Move non-Treachery encounter cards into StagingArea (or Player PlayArea if Encounter-keyword Ally!)
      if (eff.keywords.includes('Encounter') && eff.effectiveType === 'Ally') {
        moveEntityZoneRaw(state, topId, { scope: 'seat', seat: intent.seat, zone: 'PlayArea' });
      } else if (eff.effectiveType !== 'Treachery') {
        moveEntityZoneRaw(state, topId, { scope: 'shared', zone: 'StagingArea' });
      }

      // Peril locks action/response windows to `intent.seat` while resolving this reveal!
      const hasPeril = eff.keywords.includes('Peril');
      if (hasPeril) {
        state.perilSeat = intent.seat;
      }

      // Keywords ('Doomed', 'Surge') resolve independently of whether 'When Revealed' is canceled!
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
            origin: 'encounter',
            uncancelable: eff.keywords.includes('Encounter'),
          },
        });
      } else if (eff.effectiveType === 'Treachery') {
        moveEntityZoneRaw(state, topId, { scope: 'shared', zone: 'EncounterDiscard' });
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
        const generated = def.whenRevealed(state, ent, intent.seat);
        for (const gi of generated) {
          followUps.push({ kind: 'INTENT', intent: gi });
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
      // Action windows are strictly forbidden in the middle of a Sailing Test!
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
            const timeForced = findMatchingTriggers(state, registry, 'Forced', 'ON_TIME_DEPLETED', intent).filter(
              (tr) => tr.sourceEntityId === t.entityId
            );
            if (timeForced.length > 0) {
              followUps.push({ kind: 'OFFER_FORCED_BATCH', items: timeForced, triggeringEvent: intent });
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
          intent.sourceEntityId != null ? state.entities[intent.sourceEntityId]?.code ?? null : null,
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
// Continuation Stack Runner (Processes Tier 1 -> Tier 2 -> Tier 3 -> Tier 4)
// ============================================================================

export function enqueueIntents(state: GameState, intents: readonly AtomicIntent[]): void {
  // Push in reverse so the first intent is on top of the LIFO continuation stack!
  for (let i = intents.length - 1; i >= 0; i--) {
    const item = intents[i];
    if (item !== undefined) {
      state.continuationStack.push({ kind: 'INTENT', intent: item });
    }
  }
}

export function clearLastingEffectsByDuration(
  state: GameState,
  duration: 'EndOfPhase' | 'EndOfQuest' | 'EndOfCombat' | 'EndOfRound'
): void {
  state.lastingEffects = state.lastingEffects.filter((e) => e.duration !== duration);
}

/**
 * Advances `state.continuationStack` until either:
 * - A `PendingPrompt` requires player input (returns the prompt without blocking!),
 * - The game reaches a `WIN` or `LOSS` outcome, or
 * - The stack becomes empty.
 */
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
        const intents = rule.resolve({
          state,
          self: ent,
          seat: step.seat,
          event: step.triggeringEvent,
        });
        enqueueIntents(state, intents);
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
        // Multiple simultaneous Forced triggers -> First Player chooses execution order!
        const options: PromptOption[] = step.items.map((it, idx) => ({
          optionId: `forced-${idx}`,
          label: it.label,
          entityId: it.sourceEntityId,
          triggerId: it.triggerId,
        }));
        // Re-push step so `applyPromptDecision` can pop the chosen item and keep remaining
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
            if (act.condition(state, ent, seat)) {
              actionOptions.push({
                optionId: `act-${ent.entityId}-${act.id}`,
                label: `${def.title}: ${act.label}`,
                entityId: ent.entityId,
                triggerId: act.id,
              });
            }
          }
        }

        // If seat has no legal actions, auto-pass cleanly without nagging!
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

        // --- TIER 2A: Cancel Interrupts before When Revealed resolves ---
        if (intent.type === 'WHEN_REVEALED_EFFECT' && !(intent as { _cancelChecked?: boolean })._cancelChecked) {
          const cancelers = findMatchingTriggers(
            state,
            registry,
            'Response',
            'WHEN_REVEALED_EFFECT_WOULD_RESOLVE',
            intent
          );
          if (cancelers.length > 0) {
            const markedIntent: AtomicIntent = Object.assign({}, intent, { _cancelChecked: true });
            state.continuationStack.push({ kind: 'INTENT', intent: markedIntent });
            state.continuationStack.push({
              kind: 'OFFER_RESPONSES',
              items: cancelers,
              triggeringEvent: markedIntent,
            });
            break;
          }
        }

        // If a cancel effect flagged `WHEN_REVEALED_EFFECT` as canceled, discard Treachery & clear Peril!
        if (intent.type === 'WHEN_REVEALED_EFFECT' && (intent as { _canceled?: boolean })._canceled) {
          const ent = state.entities[intent.entityId];
          if (ent) {
            const eff = getEffectiveCard(state, registry, intent.entityId);
            if (eff.effectiveType === 'Treachery') {
              moveEntityZoneRaw(state, intent.entityId, { scope: 'shared', zone: 'EncounterDiscard' });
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
        const replacementIntents = checkTier2Replacement(state, registry, intent);
        if (replacementIntents !== null) {
          state.eventHistory.push({
            eventId: state.nextEventId++,
            intent,
            status: 'REPLACED',
          });
          enqueueIntents(state, replacementIntents);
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

        // Tier 4 Responses are pushed FIRST onto LIFO stack so Tier 3 Forced triggers run BEFORE them!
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

        // Push atomic follow-ups (cascade destruction, quest victory, etc.) on top so state stabilizes immediately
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

/**
 * Resolves a player's `PlayerDecision` against `state.pendingPrompt`, appends it to `state.actionLog`
 * (for deterministic Event-Sourcing replay), and resumes the 4-Tier Pipeline!
 */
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

  if (topStep.kind === 'OFFER_FORCED_BATCH') {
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
  } else if (topStep.kind === 'OFFER_RESPONSES') {
    if (chosen.isPass) {
      // Advance to remaining seats' responses
      const remainingOtherSeats = topStep.items.filter((x) => x.seat !== prompt.seatId);
      if (remainingOtherSeats.length > 0) {
        state.continuationStack.push({
          kind: 'OFFER_RESPONSES',
          items: remainingOtherSeats,
          triggeringEvent: topStep.triggeringEvent,
        });
      }
    } else {
      const sameSeatItems = topStep.items.filter((x) => x.seat === prompt.seatId);
      const idx = Number(decision.optionId.replace('resp-', ''));
      const picked = sameSeatItems[idx];
      if (picked) {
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
        // If this was a WHEN_REVEALED cancel interrupt, mark the underlying WHEN_REVEALED_EFFECT intent canceled!
        if (prompt.kind === 'CANCEL_INTERRUPT') {
          (topStep.triggeringEvent as { _canceled?: boolean })._canceled = true;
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
      }
    }
  } else if (topStep.kind === 'ACTION_WINDOW_LOOP') {
    const activeSeats =
      state.perilSeat !== null
        ? [state.perilSeat]
        : getActiveSeatsClockwise(state, state.firstPlayer);
    const curIdx = Math.max(0, activeSeats.indexOf(prompt.seatId));
    const nextSeat = activeSeats[(curIdx + 1) % Math.max(1, activeSeats.length)] ?? prompt.seatId;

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
      // After an action is taken, priority passes clockwise and consecutivePasses resets to 0!
      state.continuationStack.push({
        kind: 'ACTION_WINDOW_LOOP',
        windowId: topStep.windowId,
        nextSeat,
        consecutivePasses: 0,
      });
      if (ent && act) {
        const intents = act.execute(state, ent, prompt.seatId);
        enqueueIntents(state, intents);
      }
    }
  } else if (topStep.kind === 'SAILING_PEEK_RESOLUTION') {
    state.continuationStack.push(topStep);
  }

  return drainPipeline(state, registry);
}
