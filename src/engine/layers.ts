// Engine V2 — Continuous 5-Layer State Calculator & Relational Board Queries
// L0 Printed -> L1 Text Blanking -> L2 Type/Sphere/Trait/Control/VirtualEngagement ->
// L3 Constant & Lasting Modifiers -> L4 Floor/Caps & 'Cannot'
// Exposes pure `getLayer2Snapshot` inside `CardLayerContext` (`ctx.l2`) & virtual-aware `ctx.countEngagedEnemies`!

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
  Layer2Snapshot,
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

function parseNumericIdFallback(code: string, defNumericId?: number): number {
  if (typeof defNumericId === 'number') return defNumericId;
  const m = /-(\d{3,4})$/.exec(code);
  return m && m[1] !== undefined ? Number(m[1]) : -1;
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

/** Minimal context builder used strictly during Layer 1 & Layer 2 evaluation (no L3/L4 dependency). */
function buildEarlyLayerContext(
  state: GameState,
  registry: CardRegistryView,
  source: CardEntity
): CardLayerContext {
  const host = getAttachedHost(state, source);
  return {
    state,
    registry,
    self: source,
    attachedHost: host,
    l2: (target) => {
      const tid = typeof target === 'number' ? target : target.entityId;
      return getLayer2Snapshot(state, registry, tid);
    },
    countEngagedEnemies: (seat) => countEngagedEnemiesAtLayer2(state, registry, seat),
  };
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

    const nextVisited = new Set(visited);
    nextVisited.add(candidateId);
    if (source.entityId !== candidateId && isEntityTextBlanked(state, registry, source.entityId, nextVisited)) {
      continue;
    }

    const host = getAttachedHost(state, source);
    const ctx = buildEarlyLayerContext(state, registry, source);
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

/**
 * Evaluates strictly L0 (Printed) + L1 (Text Blanking) + L2 (`TYPE_SPHERE_CONTROL` + Virtual Engagement),
 * guarded against cycles so Layer 2 & Layer 3 rules can safely inspect `ctx.l2(other)` and `ctx.countEngagedEnemies(seat)`!
 */
export function getLayer2Snapshot(
  state: GameState,
  registry: CardRegistryView,
  entityId: EntityId,
  visitedL2: ReadonlySet<EntityId> = new Set()
): Layer2Snapshot {
  const entity = state.entities[entityId];
  if (!entity) {
    throw new Error(`Entity ${entityId} does not exist in GameState`);
  }
  const def = registry.getCard(entity.code) ?? makeFallbackDefinition(entity.code);
  const numericId = parseNumericIdFallback(entity.code, def.numericId);

  const printedType: CardType = def.type;
  let effectiveType: CardType = printedType;
  const spheres = new Set<Sphere>(def.sphere ? [def.sphere] : []);
  const traits = new Set<string>(def.traits ?? []);
  const blanked = isEntityTextBlanked(state, registry, entityId);
  const printedKeywords = new Set<Keyword>(blanked ? [] : def.keywords ?? []);
  let controller: SeatId | null = entity.controller;
  let gainsResourceOverride: boolean | undefined;
  const virtualEngagedSeats = new Set<SeatId>();

  if (!visitedL2.has(entityId)) {
    const nextVisited = new Set(visitedL2);
    nextVisited.add(entityId);

    for (const source of Object.values(state.entities)) {
      if (!isEntityInPlay(source)) continue;
      const srcDef = registry.getCard(source.code);
      if (!srcDef?.layers) continue;
      const l2Rules = srcDef.layers.filter((r) => r.layer === 'TYPE_SPHERE_CONTROL');
      if (l2Rules.length === 0) continue;
      if (isEntityTextBlanked(state, registry, source.entityId)) continue;

      const host = getAttachedHost(state, source);
      const ctx: CardLayerContext = {
        state,
        registry,
        self: source,
        attachedHost: host,
        l2: (t) => {
          const tid = typeof t === 'number' ? t : t.entityId;
          return getLayer2Snapshot(state, registry, tid, nextVisited);
        },
        countEngagedEnemies: (seat) => countEngagedEnemiesAtLayer2(state, registry, seat, nextVisited),
      };

      for (const rule of l2Rules) {
        if (rule.whileAttached) {
          if (!host || host.entityId !== entity.entityId) continue;
        } else if (rule.appliesTo) {
          if (!rule.appliesTo(ctx, entity)) continue;
        } else if (source.entityId !== entity.entityId) {
          continue;
        }
        const m = rule.apply(ctx, entity);
        if (m.setCardType !== undefined) effectiveType = m.setCardType;
        if (m.setController !== undefined) controller = m.setController;
        if (m.gainsResourceInResourcePhase !== undefined) {
          gainsResourceOverride = m.gainsResourceInResourcePhase;
        }
        for (const sp of m.addSpheres ?? []) spheres.add(sp);
        for (const tr of m.addTraits ?? []) traits.add(tr);
        for (const s of m.virtualEngagedWithSeats ?? []) virtualEngagedSeats.add(s);
      }
    }

    // Apply LastingEffects affecting L2 properties
    for (const le of state.lastingEffects) {
      if (!effectTargetsEntity(le.targetEntityIds, le.targetSeats, entity)) continue;
      const m = le.modification;
      if (m.setCardType !== undefined) effectiveType = m.setCardType;
      if (m.setController !== undefined) controller = m.setController;
      if (m.gainsResourceInResourcePhase !== undefined) {
        gainsResourceOverride = m.gainsResourceInResourcePhase;
      }
      for (const sp of m.addSpheres ?? []) spheres.add(sp);
      for (const tr of m.addTraits ?? []) traits.add(tr);
      for (const s of m.virtualEngagedWithSeats ?? []) virtualEngagedSeats.add(s);
    }
  }

  return {
    entityId,
    code: entity.code,
    numericId,
    title: def.title,
    printedType,
    effectiveType,
    spheres,
    traits,
    printedKeywords,
    isUnique: Boolean(def.unique),
    isTextBlanked: blanked,
    owner: entity.owner,
    controller,
    gainsResourceOverride,
    virtualEngagedSeats,
  };
}

/**
 * Counts enemies engaged with `seat` using Layer-2 snapshots (covers BOTH physical `EngagementArea`
 * AND virtual engagement like *Watcher in the Water*, with zero Layer-3 recursion!).
 */
export function countEngagedEnemiesAtLayer2(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId | null,
  visitedL2?: ReadonlySet<EntityId>
): number {
  const sid = seat ?? state.firstPlayer;
  const seatObj = state.seats[sid];
  if (!seatObj || seatObj.eliminated) return 0;

  let count = 0;
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    const snap = getLayer2Snapshot(state, registry, ent.entityId, visitedL2);
    if (snap.effectiveType !== 'Enemy' && snap.effectiveType !== 'Ship-Enemy') continue;
    const physical =
      ent.zone.scope === 'seat' &&
      ent.zone.zone === 'EngagementArea' &&
      ent.zone.seat === sid;
    if (physical || snap.virtualEngagedSeats.has(sid)) {
      count += 1;
    }
  }
  return count;
}

/** Collects all active `StatModification`s for `candidate` at Layer 3 (`STAT_AND_KEYWORD`) or Layer 4 (`FLOOR_CAP_CANNOT`). */
function collectLayer3Or4Modifications(
  state: GameState,
  registry: CardRegistryView,
  candidate: CardEntity,
  layer: 'STAT_AND_KEYWORD' | 'FLOOR_CAP_CANNOT'
): StatModification[] {
  const mods: StatModification[] = [];

  for (const source of Object.values(state.entities)) {
    if (!isEntityInPlay(source)) continue;
    const def = registry.getCard(source.code);
    if (!def?.layers) continue;

    const matchingRules = def.layers.filter((r) => r.layer === layer);
    if (matchingRules.length === 0) continue;
    if (isEntityTextBlanked(state, registry, source.entityId)) continue;

    const host = getAttachedHost(state, source);
    const ctx: CardLayerContext = {
      state,
      registry,
      self: source,
      attachedHost: host,
      l2: (t) => {
        const tid = typeof t === 'number' ? t : t.entityId;
        return getLayer2Snapshot(state, registry, tid);
      },
      countEngagedEnemies: (seat) => countEngagedEnemiesAtLayer2(state, registry, seat),
    };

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

  if (layer === 'STAT_AND_KEYWORD') {
    for (const le of state.lastingEffects) {
      if (effectTargetsEntity(le.targetEntityIds, le.targetSeats, candidate)) {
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
 * - L2: Type, Sphere, Trait, Control & Virtual Engagement Mutation (e.g. *Sword-thain* Ally -> Hero)
 * - L3: Constant ('While') & Lasting ('Until end of...') Stat/Keyword Modifiers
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

  // --- Layers 0, 1, and 2 via pure Layer2Snapshot ---
  const l2Snap = getLayer2Snapshot(state, registry, entityId);
  const spheres = new Set<Sphere>(l2Snap.spheres);
  const traits = new Set<string>(l2Snap.traits);
  const keywords = new Set<Keyword>(l2Snap.printedKeywords);
  const keywordValues: Record<string, number> = l2Snap.isTextBlanked
    ? {}
    : { ...(def.keywordValues ?? {}) };
  const virtualEngagedSeats = new Set<SeatId>(l2Snap.virtualEngagedSeats);

  // --- Layer 3: Constant ('While') & Lasting ('Until end of...') Modifiers ---
  let willpower = def.willpower ?? 0;
  let hitPoints = def.hitPoints ?? 0;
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

  let doesNotExhaustToQuest = false;
  let doesNotExhaustToDefend = false;
  let doesNotExhaustToAttack = false;

  let questMode: QuestMode = keywords.has('Battle')
    ? 'Battle'
    : keywords.has('Siege')
      ? 'Siege'
      : 'Willpower';

  const restrictions = new Set<RestrictionKind>();
  let minWpFloor: number | null = null;
  let forceZeroThreat = false;

  const l3Mods = collectLayer3Or4Modifications(state, registry, entity, 'STAT_AND_KEYWORD');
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
    if (m.doesNotExhaustToQuest) doesNotExhaustToQuest = true;
    if (m.doesNotExhaustToDefend) doesNotExhaustToDefend = true;
    if (m.doesNotExhaustToAttack) doesNotExhaustToAttack = true;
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
  let attack = baseAttack + atkDeltaSum;
  let defense = baseDefense + defDeltaSum;
  hitPoints += hpDeltaSum;
  let threat = forceZeroThreat ? 0 : baseThreat + thrDeltaSum;
  questPoints += qpDeltaSum;
  resourceCost += costDeltaSum;

  // --- Layer 4: Floors (>= 0), Keyword-Derived Restrictions, & 'Cannot' Rules ---
  const l4Mods = collectLayer3Or4Modifications(state, registry, entity, 'FLOOR_CAP_CANNOT');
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
    (l2Snap.gainsResourceOverride ?? l2Snap.effectiveType === 'Hero');

  return {
    entityId,
    code: entity.code,
    numericId: l2Snap.numericId,
    title: def.title,
    printedType: l2Snap.printedType,
    effectiveType: l2Snap.effectiveType,
    spheres: [...spheres],
    traits: [...traits],
    keywords: [...keywords],
    keywordValues,
    isUnique: l2Snap.isUnique,
    isTextBlanked: l2Snap.isTextBlanked,
    owner: entity.owner,
    controller: l2Snap.controller,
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
    doesNotExhaustToQuest,
    doesNotExhaustToDefend,
    doesNotExhaustToAttack,
    questMode,
    restrictions,
    virtualEngagedSeats,
  };
}

// ============================================================================
// Relational Predicates (Decoupled from Physical Zones!)
// ============================================================================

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
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    if (ent.controller !== seatId) continue;
    const eff = getEffectiveCard(state, registry, ent.entityId);
    if (eff.restrictions.has(restriction)) return true;
  }
  return false;
}

export function getActiveQuestEntityId(state: GameState): EntityId | null {
  if (state.activeQuestTargetId !== null && state.entities[state.activeQuestTargetId]) {
    return state.activeQuestTargetId;
  }
  return state.sharedZones.ActiveQuest[0] ?? null;
}

export function getCurrentQuestMode(state: GameState, registry: CardRegistryView): QuestMode {
  const qid = getActiveQuestEntityId(state);
  if (qid === null) return 'Willpower';
  return getEffectiveCard(state, registry, qid).questMode;
}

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

export function calculateStagingThreat(state: GameState, registry: CardRegistryView): number {
  let total = 0;
  for (const eid of state.sharedZones.StagingArea) {
    const eff = getEffectiveCard(state, registry, eid);
    total += eff.threat;
  }
  return total;
}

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
