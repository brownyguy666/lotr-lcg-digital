// Engine V2 — Pure Stateless Board Query Helpers for Declarative Card Modules (`src/cards/`)
// Zero module-level Maps or global state; reads strictly from `CardLayerContext` (`ctx.l2`, `ctx.registry`, `ctx.state`).

import { getAttachmentsOf } from '../engine/state';
import { CardEntity, CardLayerContext, EntityId, GameState, SeatId } from '../engine/types';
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
