// @lotr/engine/pipeline — Tier 1 Cannot/Immune Gatekeeper & Phase Action Legality (100% Headless)
import { getActiveSeatsClockwise, getEffectiveCard, isEngagedWith, isEntityTextBlanked, isSeatRestricted } from '../layers';
import { CardRegistryView, isEntityInPlay } from '../state';
import { assertNever, AtomicIntent, EffectOrigin, EntityId, GameState, SeatId, TargetFilterIntentKind } from '../types';
import { totalAvailableResourcesForSphere } from './resources';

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

export function isTargetCandidateLegal(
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

export function isUniqueTitleAlreadyInPlay(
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

export function getSeatMaxOptionalEngagements(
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

export function findLegalDefendersForAttack(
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

export function findLegalAttackersForTarget(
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

export function findAttackableEnemiesForSeat(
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
