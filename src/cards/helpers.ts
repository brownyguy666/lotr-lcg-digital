// Engine V2 — Pure Stateless Board Query Helpers for Declarative Card Modules (`src/cards/`)
// Zero module-level Maps or global state; reads strictly from `CardLayerContext` (`ctx.l2`, `ctx.registry`, `ctx.state`).

import { getAttachmentsOf, isEntityInPlay } from '../engine/state';
import {
  CardEntity,
  CardLayerContext,
  EntityId,
  GameState,
  Layer2Snapshot,
  SeatId,
} from '../engine/types';
import { numericIndexFromCode } from './catalog';

const QUEST_STAGE_NUMBER_BY_INDEX: Readonly<Record<number, number>> = {
  118: 1,
  119: 2,
  120: 3,
  121: 3,
  122: 1,
  123: 2,
  124: 3,
  125: 1,
  126: 2,
  127: 3,
  139: 1,
  140: 2,
  141: 3,
  142: 1,
  143: 2,
  144: 3,
  145: 4,
  377: 1,
  378: 1,
  379: 2,
  380: 1,
  381: 2,
  382: 1,
  383: 2,
  384: 3,
  385: 1,
  386: 2,
  387: 3,
  388: 1,
  389: 2,
  390: 3,
  391: 1,
  392: 2,
  393: 1,
  394: 2,
  395: 1,
  396: 2,
  397: 3,
  605: 1,
  606: 2,
  607: 3,
  626: 1,
  627: 2,
  628: 3,
  645: 1,
  646: 2,
  664: 1,
  665: 2,
  666: 3,
  667: 4,
  689: 1,
  690: 2,
  691: 3,
  714: 1,
  715: 2,
  716: 3,
  717: 3,
  718: 3,
  719: 3,
  720: 4,
};

export function cardIdx(entity: CardEntity): number {
  return numericIndexFromCode(entity.code) ?? -1;
}

export function isCharacterType(type: string): boolean {
  return type === 'Hero' || type === 'Ally' || type === 'Objective-Ally';
}

export function getActiveQuestStageNumber(state: GameState): number {
  const qid = state.sharedZones.ActiveQuest[0];
  if (qid === undefined) return 1;
  const qEnt = state.entities[qid];
  if (!qEnt) return 1;
  return QUEST_STAGE_NUMBER_BY_INDEX[cardIdx(qEnt)] ?? 1;
}

export function getActiveQuestNumericId(state: GameState): number {
  const qid = state.sharedZones.ActiveQuest[0];
  if (qid === undefined) return -1;
  const qEnt = state.entities[qid];
  return qEnt ? cardIdx(qEnt) : -1;
}

export function getActiveQuestProgress(state: GameState): number {
  const qid = state.sharedZones.ActiveQuest[0];
  if (qid === undefined) return 0;
  return state.entities[qid]?.progress ?? 0;
}

export function getSeatThreat(state: GameState, seat: SeatId | null): number {
  const sid = seat ?? state.firstPlayer;
  return state.seats[sid]?.threat ?? 0;
}

/** Counts Restricted attachments on `hostId` using Layer-2 snapshots (no global Map or hardcoded ID list!). */
export function countAttachedRestrictedViaL2(ctx: CardLayerContext, hostId: EntityId): number {
  return getAttachmentsOf(ctx.state, hostId).filter((att) =>
    ctx.l2(att).printedKeywords.has('Restricted')
  ).length;
}

/** Checks if any card of `victoryType` in `VictoryDisplay` shares a Layer-2 trait with `target`. */
export function sharesTraitWithVictoryDisplayViaL2(
  ctx: CardLayerContext,
  target: CardEntity,
  victoryType: 'Location' | 'Enemy'
): boolean {
  const targetSnap = ctx.l2(target);
  if (targetSnap.traits.size === 0) return false;
  return ctx.state.sharedZones.VictoryDisplay.some((vid) => {
    const vEnt = ctx.state.entities[vid];
    if (!vEnt) return false;
    const vSnap = ctx.l2(vEnt);
    if (vSnap.effectiveType !== victoryType) return false;
    for (const tr of vSnap.traits) {
      if (targetSnap.traits.has(tr)) return true;
    }
    return false;
  });
}

/** Counts in-play `Hobbit` heroes controlled by `seat` using pure Layer-2 snapshots. */
export function countControlledHobbitHeroesViaL2(
  ctx: CardLayerContext,
  seat: SeatId | null
): number {
  if (seat === null) return 0;
  let count = 0;
  for (const e of Object.values(ctx.state.entities)) {
    if (!isEntityInPlay(e) || e.controller !== seat) continue;
    const snap = ctx.l2(e);
    if (snap.effectiveType === 'Hero' && snap.traits.has('Hobbit')) {
      count += 1;
    }
  }
  return count;
}

/** Checks whether `enemyId`'s printed engagement cost exceeds `seat`'s threat. */
export function isEnemyHigherEngagementThanThreat(
  ctx: CardLayerContext,
  enemyId: EntityId | null,
  seat: SeatId | null
): boolean {
  if (enemyId === null) return false;
  const enemy = ctx.state.entities[enemyId];
  if (!enemy) return false;
  const def = ctx.registry.getCard(enemy.code);
  const eng = def?.engagementCost;
  if (typeof eng !== 'number') return false;
  return eng > getSeatThreat(ctx.state, seat);
}

/** Returns the top (most recently discarded) entity in `seat`'s `PlayerDiscard` pile. */
export function getTopDiscardEntity(
  state: GameState,
  seat: SeatId | null
): CardEntity | undefined {
  if (seat === null) return undefined;
  const pile = state.seats[seat]?.zones.PlayerDiscard;
  if (!pile || pile.length === 0) return undefined;
  const topId = pile[pile.length - 1];
  return topId !== undefined ? state.entities[topId] : undefined;
}

/** Counts copies of `numericId` in `seat`'s `PlayerDiscard` pile. */
export function countDiscardCopiesByNumericId(
  state: GameState,
  seat: SeatId | null,
  numericId: number
): number {
  if (seat === null) return 0;
  const pile = state.seats[seat]?.zones.PlayerDiscard;
  if (!pile || pile.length === 0) return 0;
  let count = 0;
  for (const eid of pile) {
    const ent = state.entities[eid];
    if (ent && cardIdx(ent) === numericId) count += 1;
  }
  return count;
}

/** Counts in-play entities controlled by `seat` matching `predicate` on their Layer-2 snapshot. */
export function countControlledByPredicateViaL2(
  ctx: CardLayerContext,
  seat: SeatId | null,
  predicate: (snap: Layer2Snapshot, ent: CardEntity) => boolean
): number {
  if (seat === null) return 0;
  let count = 0;
  for (const e of Object.values(ctx.state.entities)) {
    if (!isEntityInPlay(e) || e.controller !== seat) continue;
    if (predicate(ctx.l2(e), e)) count += 1;
  }
  return count;
}

/** Checks if `hostId` has at least one attached card possessing `trait` at Layer 2. */
export function entityHasAttachedTraitViaL2(
  ctx: CardLayerContext,
  hostId: EntityId,
  trait: string
): boolean {
  return getAttachmentsOf(ctx.state, hostId).some((att) => ctx.l2(att).traits.has(trait));
}
