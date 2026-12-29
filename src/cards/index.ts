// Engine V2 — Full Card & Scenario Catalog Entry Point (`MEC101–MEC107`: 377 Cards, 5 Scenarios, 6 Starter Decks)
// Zero global state: returns an isolated `FullCatalogBundle` instance.

import { CardRegistry } from '../engine/dsl';
import { CardCode } from '../engine/types';
import {
  cardCodeForIndex,
  hydrateCatalogRegistry,
  normalizeRawCard,
  numericIndexFromCode,
  RawCardsDataset,
  RawStarterDeck,
} from './catalog';
import { MEC101_CARD_PATCHES } from './mec101';
import { MEC102_CARD_PATCHES } from './mec102';
import { MEC103_106_CARD_PATCHES } from './mec103_106';
import { MEC107_CARD_PATCHES } from './mec107';
import { MEC108_CARD_PATCHES } from './mec108';
import { MEC109_CARD_PATCHES } from './mec109';
import { MEC110_CARD_PATCHES } from './mec110';
import {
  CampaignDefinition,
  INSTALLED_SCENARIOS,
  InstalledScenarioMeta,
  MirkwoodPathsCampaign,
  registerInstalledScenarios,
} from './scenarios';

export interface FullCatalogBundle {
  readonly registry: CardRegistry;
  readonly codeByIndex: ReadonlyMap<number, CardCode>;
  readonly indexByCode: ReadonlyMap<CardCode, number>;
  readonly scenarios: readonly InstalledScenarioMeta[];
  readonly campaign: CampaignDefinition;
  readonly starterDecks: readonly RawStarterDeck[];
}

export function createFullCatalogRegistry(dataset: RawCardsDataset): FullCatalogBundle {
  const { registry, codeByIndex, indexByCode } = hydrateCatalogRegistry(dataset, [
    MEC101_CARD_PATCHES,
    MEC102_CARD_PATCHES,
    MEC103_106_CARD_PATCHES,
    MEC107_CARD_PATCHES,
    MEC108_CARD_PATCHES,
    MEC109_CARD_PATCHES,
    MEC110_CARD_PATCHES,
  ]);

  registerInstalledScenarios(registry);

  return {
    registry,
    codeByIndex,
    indexByCode,
    scenarios: INSTALLED_SCENARIOS,
    campaign: MirkwoodPathsCampaign,
    starterDecks: dataset.meta?.starter_decks ?? [],
  };
}

export * from './dsl/abilities';
export * from './bridge';
export {
  cardCodeForIndex,
  INSTALLED_SCENARIOS,
  MEC101_CARD_PATCHES,
  MEC102_CARD_PATCHES,
  MEC103_106_CARD_PATCHES,
  MEC107_CARD_PATCHES,
  MEC108_CARD_PATCHES,
  MEC109_CARD_PATCHES,
  MEC110_CARD_PATCHES,
  MirkwoodPathsCampaign,
  normalizeRawCard,
  numericIndexFromCode,
};
export type { CampaignDefinition, InstalledScenarioMeta, RawCardsDataset, RawStarterDeck };
