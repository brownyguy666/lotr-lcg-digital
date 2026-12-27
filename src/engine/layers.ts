// Engine V2 — Continuous 5-Layer State Calculator & Relational Board Queries
// L0 Printed -> L1 Text Blanking -> L2 Type/Sphere/Control -> L3 Constant & Lasting Modifiers -> L4 Floor/Caps & 'Cannot'

import { CardRegistryView, isEntityInPlay } from './state';
import {
  CardDefinition,
  CardEntity,
  CardLayerContext,
  CardType,
  EffectiveCard,
  EntityId,
  GameState,
  Keyword,
  QuestMode,
  RestrictionKind,
  SeatId,
  Sphere,
  StatModification,
} from './types';

function makeFallbackDefinition(code: string): CardDefinition {
  return {
    code,
    title: code,
    type: 'Objective',
  };
}

function getAttachedHost(state: GameState, entity: CardEntity): CardEntity | null {
  if (entity.zone.scope === 'attached') {
    return state.entities[entity.zone.hostId] ?? null;
  }
  return null;
}

function effectTargetsEntity(
  targetEntityIds: readonly EntityId[] | undefined,
  targetSeats: readonly SeatId[] | undefined,
  candidate: CardEntity
): boolean {
  if (targetEntityIds && targetEntityIds.includes(candidate.entityId)) return true;
  if (targetSeats && candidate.controller !== null && targetSeats.includes(candidate.controller)) {
    return true;
  }
  return false;
}

/**
 * Layer 1 Helper: Determines whether `candidate`'s printed text box is currently blanked
 * (by any lasting effect such as *The Company Divided* OR by an active in-play card's TEXT_BLANKING layer).
 */
export function isEntityTextBlanked(
  state: GameState,
  registry: CardRegistryView,
  candidateId: EntityId,
  visited: ReadonlySet<EntityId> = new Set()
): boolean {
  const candidate = state.entities[candidateId];
  if (!candidate) return false;

  // 1. Check lasting effects first (never cycle)
  for (const le of state.lastingEffects) {
    if (
      le.modification.blankPrintedText &&
      effectTargetsEntity(le.targetEntityIds, le.targetSeats, candidate)
    ) {
      return true;
    }
  }

  // 2. Check active in-play cards' TEXT_BLANKING layer rules (guarded against cycles)
  for (const source of Object.values(state.entities)) {
    if (!isEntityInPlay(source)) continue;
    if (visited.has(source.entityId)) continue;
    const def = registry.getCard(source.code);
    if (!def?.layers) continue;

    const blankRules = def.layers.filter((r) => r.layer === 'TEXT_BLANKING');
    if (blankRules.length === 0) continue;

    // A blanked card cannot blank another card
    const nextVisited = new Set(visited);
    nextVisited.add(candidateId);
    if (source.entityId !== candidateId && isEntityTextBlanked(state, registry, source.entityId, nextVisited)) {
      continue;
    }

    const host = getAttachedHost(state, source);
    const ctx: CardLayerContext = { state, self: source, attachedHost: host };
    for (const rule of blankRules) {
      if (rule.whileAttached && (!host || host.entityId !== candidate.entityId)) continue;
      if (rule.appliesTo && !rule.appliesTo(ctx, candidate)) continue;
      if (!rule.whileAttached && !rule.appliesTo && source.entityId !== candidate.entityId) continue;
      const mod = rule.apply(ctx, candidate);
      if (mod.blankPrintedText) return true;
    }
  }

  return false;
}

/** Collects all active `StatModification`s for `candidate` at a specific layer. */
function collectLayerModifications(
  state: GameState,
  registry: CardRegistryView,
  candidate: CardEntity,
  layer: 'TYPE_SPHERE_CONTROL' | 'STAT_AND_KEYWORD' | 'FLOOR_CAP_CANNOT'
): StatModification[] {
  const mods: StatModification[] = [];

  // 1. Continuous rules on active, non-blanked in-play entities
  for (const source of Object.values(state.entities)) {
    if (!isEntityInPlay(source)) continue;
    const def = registry.getCard(source.code);
    if (!def?.layers) continue;

    const matchingRules = def.layers.filter((r) => r.layer === layer);
    if (matchingRules.length === 0) continue;

    // Layer 1 enforcement: if source's text box is blanked, its continuous rules are inactive!
    if (isEntityTextBlanked(state, registry, source.entityId)) continue;

    const host = getAttachedHost(state, source);
    const ctx: CardLayerContext = { state, self: source, attachedHost: host };
    for (const rule of matchingRules) {
      if (rule.whileAttached) {
        if (!host || host.entityId !== candidate.entityId) continue;
      } else if (rule.appliesTo) {
        if (!rule.appliesTo(ctx, candidate)) continue;
      } else if (source.entityId !== candidate.entityId) {
        continue;
      }
      mods.push(rule.apply(ctx, candidate));
    }
  }

  // 2. Serializable LastingEffects ('Until end of phase/round', 'WhileResolving', etc.)
  // Lasting effects survive even after their source card leaves play!
  if (layer === 'TYPE_SPHERE_CONTROL' || layer === 'STAT_AND_KEYWORD' || layer === 'FLOOR_CAP_CANNOT') {
    for (const le of state.lastingEffects) {
      if (!effectTargetsEntity(le.targetEntityIds, le.targetSeats, candidate)) continue;
      if (layer === 'TYPE_SPHERE_CONTROL') {
        if (
          le.modification.setCardType !== undefined ||
          le.modification.setController !== undefined ||
          le.modification.addSpheres !== undefined ||
          le.modification.addTraits !== undefined ||
          le.modification.gainsResourceInResourcePhase !== undefined
        ) {
          mods.push(le.modification);
        }
      } else if (layer === 'STAT_AND_KEYWORD') {
        mods.push(le.modification);
      }
    }
  }

  return mods;
}

/**
 * Evaluates a card entity through all 5 Official Layers:
 * - L0: Printed Card Data
 * - L1: Text Blanking (disables printed keywords/abilities/triggers without removing traits or attachments)
 * - L2: Type, Sphere, Trait & Control Mutation (e.g. *Sword-thain* Ally -> Hero)
 * - L3: Constant ('While') & Lasting ('Until end of...') Stat/Keyword/Engagement Modifiers
 * - L4: Floors (>= 0), Hit Point Computation, & Absolute 'Cannot' / 'Immune' Restrictions
 */
export function getEffectiveCard(
  state: GameState,
  registry: CardRegistryView,
  entityId: EntityId
): EffectiveCard {
  const entity = state.entities[entityId];
  if (!entity) {
    throw new Error(`Entity ${entityId} does not exist in GameState`);
  }
  const def = registry.getCard(entity.code) ?? makeFallbackDefinition(entity.code);

  // --- Layer 0: Printed Data ---
  const printedType: CardType = def.type;
  let effectiveType: CardType = printedType;
  const spheres = new Set<Sphere>(def.sphere ? [def.sphere] : []);
  const traits = new Set<string>(def.traits ?? []);

  // --- Layer 1: Text Blanking ---
  const blanked = isEntityTextBlanked(state, registry, entityId);
  // Printed keywords in text box are blanked if `blanked === true` (traits & spheres remain!)
  const keywords = new Set<Keyword>(blanked ? [] : def.keywords ?? []);
  const keywordValues: Record<string, number> = blanked ? {} : { ...(def.keywordValues ?? {}) };

  let controller: SeatId | null = entity.controller;
  let gainsResourceOverride: boolean | undefined;

  // --- Layer 2: Type, Sphere, Trait & Control Mutation ---
  const l2Mods = collectLayerModifications(state, registry, entity, 'TYPE_SPHERE_CONTROL');
  for (const m of l2Mods) {
    if (m.setCardType !== undefined) effectiveType = m.setCardType;
    if (m.setController !== undefined) controller = m.setController;
    if (m.gainsResourceInResourcePhase !== undefined) {
      gainsResourceOverride = m.gainsResourceInResourcePhase;
    }
    for (const sp of m.addSpheres ?? []) spheres.add(sp);
    for (const tr of m.addTraits ?? []) traits.add(tr);
  }

  // --- Layer 3: Constant ('While') & Lasting ('Until end of...') Modifiers ---
  let willpower = def.willpower ?? 0;
  let attack = def.attack ?? 0;
  let defense = def.defense ?? 0;
  let hitPoints = def.hitPoints ?? 0;
  let threat = def.threat ?? 0;
  const engagementCost = def.engagementCost ?? 0;
  let resourceCost = def.resourceCost ?? 0;
  let questPoints = def.questPoints ?? 0;
  const victoryPoints = def.victoryPoints ?? 0;

  let baseAttack = def.attack ?? 0;
  let baseDefense = def.defense ?? 0;
  let baseThreat = def.threat ?? 0;
  let wpDeltaSum = 0;
  let atkDeltaSum = 0;
  let defDeltaSum = 0;
  let hpDeltaSum = 0;
  let thrDeltaSum = 0;
  let qpDeltaSum = 0;
  let costDeltaSum = 0;

  let questMode: QuestMode = keywords.has('Battle')
    ? 'Battle'
    : keywords.has('Siege')
      ? 'Siege'
      : 'Willpower';

  const restrictions = new Set<RestrictionKind>();
  const virtualEngagedSeats = new Set<SeatId>();
  let minWpFloor: number | null = null;
  let forceZeroThreat = false;

  const l3Mods = collectLayerModifications(state, registry, entity, 'STAT_AND_KEYWORD');
  for (const m of l3Mods) {
    if (m.setAttack !== undefined) baseAttack = m.setAttack;
    if (m.setDefense !== undefined) baseDefense = m.setDefense;
    if (m.setThreat !== undefined) {
      if (m.setThreat === 0 && (def.threat ?? 0) > 0) {
        forceZeroThreat = true;
      } else {
        baseThreat = m.setThreat;
      }
    }
    wpDeltaSum += m.willpowerDelta ?? 0;
    atkDeltaSum += m.attackDelta ?? 0;
    defDeltaSum += m.defenseDelta ?? 0;
    hpDeltaSum += m.hitPointsDelta ?? 0;
    thrDeltaSum += m.threatDelta ?? 0;
    qpDeltaSum += m.questPointsDelta ?? 0;
    costDeltaSum += m.costDelta ?? 0;
    if (m.minWillpowerFloor !== undefined) {
      minWpFloor = minWpFloor === null ? m.minWillpowerFloor : Math.max(minWpFloor, m.minWillpowerFloor);
    }
    for (const kw of m.addKeywords ?? []) keywords.add(kw);
    for (const sp of m.addSpheres ?? []) spheres.add(sp);
    for (const tr of m.addTraits ?? []) traits.add(tr);
    for (const r of m.addRestrictions ?? []) restrictions.add(r);
    for (const s of m.virtualEngagedWithSeats ?? []) virtualEngagedSeats.add(s);
    if (m.setQuestMode !== undefined) questMode = m.setQuestMode;
  }

  willpower += wpDeltaSum;
  attack = baseAttack + atkDeltaSum;
  defense = baseDefense + defDeltaSum;
  hitPoints += hpDeltaSum;
  threat = forceZeroThreat ? 0 : baseThreat + thrDeltaSum;
  questPoints += qpDeltaSum;
  resourceCost += costDeltaSum;

  // --- Layer 4: Floors (>= 0), Keyword-Derived Restrictions, & 'Cannot' Rules ---
  const l4Mods = collectLayerModifications(state, registry, entity, 'FLOOR_CAP_CANNOT');
  for (const m of l4Mods) {
    if (m.setThreat === 0) {
      threat = 0;
      forceZeroThreat = true;
    }
    if (m.minWillpowerFloor !== undefined) {
      minWpFloor = minWpFloor === null ? m.minWillpowerFloor : Math.max(minWpFloor, m.minWillpowerFloor);
    }
    for (const r of m.addRestrictions ?? []) restrictions.add(r);
    for (const s of m.virtualEngagedWithSeats ?? []) virtualEngagedSeats.add(s);
  }

  if (keywords.has('Indestructible')) {
    restrictions.add('CANNOT_BE_DESTROYED');
  }
  if (keywords.has('Battle') && questMode === 'Willpower') {
    questMode = 'Battle';
  } else if (keywords.has('Siege') && questMode === 'Willpower') {
    questMode = 'Siege';
  }

  willpower = Math.max(0, willpower);
  if (minWpFloor !== null) {
    willpower = Math.max(minWpFloor, willpower);
  }
  attack = Math.max(0, attack);
  defense = Math.max(0, defense);
  hitPoints = Math.max(0, hitPoints);
  threat = forceZeroThreat ? 0 : Math.max(0, threat);
  resourceCost = Math.max(0, resourceCost);
  questPoints = Math.max(0, questPoints);
  const remainingHitPoints = Math.max(0, hitPoints - entity.damage);

  const gainsResourceInResourcePhase =
    !restrictions.has('CANNOT_GAIN_RESOURCES') &&
    (gainsResourceOverride ?? effectiveType === 'Hero');

  return {
    entityId,
    code: entity.code,
    title: def.title,
    printedType,
    effectiveType,
    spheres: [...spheres],
    traits: [...traits],
    keywords: [...keywords],
    keywordValues,
    isUnique: Boolean(def.unique),
    isTextBlanked: blanked,
    owner: entity.owner,
    controller,
    willpower,
    attack,
    defense,
    hitPoints,
    remainingHitPoints,
    threat,
    engagementCost,
    resourceCost,
    questPoints,
    victoryPoints,
    gainsResourceInResourcePhase,
    questMode,
    restrictions,
    virtualEngagedSeats,
  };
}

// ============================================================================
// Relational Predicates (Decoupled from Physical Zones!)
// ============================================================================

/**
 * Checks if `enemyId` is considered engaged with `seatId`.
 * Supports BOTH physical `EngagementArea` placement AND virtual engagement from `StagingArea`
 * (e.g. *Watcher in the Water* in MEC109: stays in `StagingArea` yet engaged with every active player!).
 */
export function isEngagedWith(
  state: GameState,
  registry: CardRegistryView,
  enemyId: EntityId,
  seatId: SeatId
): boolean {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return false;
  const ent = state.entities[enemyId];
  if (!ent || !isEntityInPlay(ent)) return false;

  if (ent.zone.scope === 'seat' && ent.zone.zone === 'EngagementArea' && ent.zone.seat === seatId) {
    return true;
  }
  const eff = getEffectiveCard(state, registry, enemyId);
  return eff.virtualEngagedSeats.has(seatId);
}

/** Returns all enemies currently engaged (physically OR virtually) with `seatId`. */
export function getEngagedEnemiesOfSeat(
  state: GameState,
  registry: CardRegistryView,
  seatId: SeatId
): EffectiveCard[] {
  const result: EffectiveCard[] = [];
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    if (eff.effectiveType !== 'Enemy' && eff.effectiveType !== 'Ship-Enemy') continue;
    if (
      (ent.zone.scope === 'seat' && ent.zone.zone === 'EngagementArea' && ent.zone.seat === seatId) ||
      eff.virtualEngagedSeats.has(seatId)
    ) {
      result.push(eff);
    }
  }
  return result;
}

/** Checks whether a seat-level restriction (such as `CANNOT_DRAW_CARDS` or `CANNOT_REDUCE_THREAT`) is active. */
export function isSeatRestricted(
  state: GameState,
  registry: CardRegistryView,
  seatId: SeatId,
  restriction: RestrictionKind
): boolean {
  for (const le of state.lastingEffects) {
    if (le.targetSeats?.includes(seatId) && le.modification.addRestrictions?.includes(restriction)) {
      return true;
    }
  }
  // Also check Heroes/cards controlled by `seatId`
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    if (ent.controller !== seatId) continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    if (eff.restrictions.has(restriction)) return true;
  }
  return false;
}

/** Resolves the active quest card (either a chosen Side Quest or the current Main Quest stage). */
export function getActiveQuestEntityId(state: GameState): EntityId | null {
  if (state.activeQuestTargetId !== null && state.entities[state.activeQuestTargetId]) {
    return state.activeQuestTargetId;
  }
  return state.sharedZones.ActiveQuest[0] ?? null;
}

/** Determines whether the current quest uses `Willpower`, `Battle` (`Attack`), or `Siege` (`Defense`). */
export function getCurrentQuestMode(state: GameState, registry: CardRegistryView): QuestMode {
  const qid = getActiveQuestEntityId(state);
  if (qid === null) return 'Willpower';
  return getEffectiveCard(state, registry, qid).questMode;
}

/** Calculates total committed questing power across all active seats (honoring `Willpower`, `Battle`, and `Siege`). */
export function calculateCommittedQuestTotal(state: GameState, registry: CardRegistryView): number {
  const mode = getCurrentQuestMode(state, registry);
  let total = 0;
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent) || !ent.committedToQuest) continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    if (mode === 'Battle') total += eff.attack;
    else if (mode === 'Siege') total += eff.defense;
    else total += eff.willpower;
  }
  return total;
}

/** Calculates total staging threat (excluding `ActiveLocation` unless modified). */
export function calculateStagingThreat(state: GameState, registry: CardRegistryView): number {
  let total = 0;
  for (const eid of state.sharedZones.StagingArea) {
    const eff = getEffectiveCard(state, registry, eid);
    total += eff.threat;
  }
  return total;
}

/** Returns seat order clockwise starting from `startSeat` (skipping eliminated seats). */
export function getActiveSeatsClockwise(state: GameState, startSeat: SeatId = state.firstPlayer): SeatId[] {
  const order = state.seatOrder;
  if (order.length === 0) return [];
  const startIdx = Math.max(0, order.indexOf(startSeat));
  const out: SeatId[] = [];
  for (let offset = 0; offset < order.length; offset++) {
    const sid = order[(startIdx + offset) % order.length];
    if (sid !== undefined && !state.seats[sid]?.eliminated) {
      out.push(sid);
    }
  }
  return out;
}
