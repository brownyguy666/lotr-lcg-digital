// Engine V2 — Shared Board Query Helpers for Declarative Card Modules (`src/cards/`)
// Pure functions operating on `GameState` + immutable `CardDefinition` metadata.

import { getAttachmentsOf, isEntityInPlay } from '../engine/state';
import { CardCode, CardDefinition, CardEntity, CardType, EntityId, GameState, SeatId } from '../engine/types';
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
};

const immutableMetaByCode = new Map<CardCode, CardDefinition>();

export function indexImmutableCardDefinitions(defs: readonly CardDefinition[]): void {
  for (const d of defs) {
    immutableMetaByCode.set(d.code, d);
  }
}

export function getPrintedMeta(entity: CardEntity): CardDefinition | undefined {
  return immutableMetaByCode.get(entity.code);
}

export function printedTypeOf(entity: CardEntity): CardType | undefined {
  return immutableMetaByCode.get(entity.code)?.type;
}

export function isRestrictedEntity(entity: CardEntity): boolean {
  const idx = cardIdx(entity);
  if ([20, 53, 54, 55, 56, 115, 116, 117, 167].includes(idx)) return true;
  return Boolean(immutableMetaByCode.get(entity.code)?.keywords?.includes('Restricted'));
}

export function cardIdx(entity: CardEntity): number {
  return numericIndexFromCode(entity.code) ?? -1;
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

export function countEngagedEnemiesWithSeat(state: GameState, seat: SeatId | null): number {
  const sid = seat ?? state.firstPlayer;
  return state.seats[sid]?.zones.EngagementArea.length ?? 0;
}

export function hasAttachedCardIndex(state: GameState, hostId: EntityId, targetNumericId: number): boolean {
  return getAttachmentsOf(state, hostId).some((a) => cardIdx(a) === targetNumericId);
}

export function countAttachedIndex(state: GameState, hostId: EntityId, targetNumericId: number): number {
  return getAttachmentsOf(state, hostId).filter((a) => cardIdx(a) === targetNumericId).length;
}

export function countAttachedRestrictedOnHost(state: GameState, hostId: EntityId): number {
  return getAttachmentsOf(state, hostId).filter((a) => isRestrictedEntity(a)).length;
}

/** Checks printed + Layer-2 granted traits (`Steward of Gondor` -> Gondor, `Lothíriel + Éomer` -> Rohan, `Elf-friend` -> Noldor/Silvan). */
export function entityHasEffectiveTrait(
  state: GameState,
  entity: CardEntity,
  traitName: string
): boolean {
  const meta = getPrintedMeta(entity);
  if (meta?.traits?.includes(traitName)) return true;
  if (traitName === 'Gondor' && hasAttachedCardIndex(state, entity.entityId, 19)) return true;
  if (
    (traitName === 'Noldor' || traitName === 'Silvan') &&
    hasAttachedCardIndex(state, entity.entityId, 371)
  ) {
    return true;
  }
  if (
    traitName === 'Rohan' &&
    cardIdx(entity) === 276 &&
    Object.values(state.entities).some((e) => isEntityInPlay(e) && cardIdx(e) === 274)
  ) {
    return true;
  }
  return false;
}

/** Checks if any card of `victoryType` in `VictoryDisplay` shares an effective trait with `target`. */
export function sharesTraitWithVictoryDisplay(
  state: GameState,
  target: CardEntity,
  victoryType: 'Location' | 'Enemy'
): boolean {
  const targetMeta = getPrintedMeta(target);
  const targetTraits = targetMeta?.traits ?? [];
  if (targetTraits.length === 0) return false;
  return state.sharedZones.VictoryDisplay.some((vid) => {
    const vEnt = state.entities[vid];
    if (!vEnt) return false;
    const vMeta = getPrintedMeta(vEnt);
    if (!vMeta || vMeta.type !== victoryType) return false;
    return (vMeta.traits ?? []).some((tr) => targetTraits.includes(tr));
  });
}
