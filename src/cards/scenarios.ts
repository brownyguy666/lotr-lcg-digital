// Engine V2 — Declarative TypeScript Scenario & Campaign Registry (`MEC101` + `MEC102` 5-Chapter Mirkwood Paths)

import { CardRegistry, defineScenario } from '../engine/dsl';
import { ScenarioDefinition } from '../engine/types';

export interface InstalledScenarioMeta extends ScenarioDefinition {
  readonly scenarioIndex: 0 | 1 | 2 | 3 | 4;
  readonly pack: 'mec101' | 'mec102';
  readonly difficultyRating: number;
  readonly questCardIndices: readonly number[];
}

export const PassageThroughMirkwoodScenario: InstalledScenarioMeta = {
  ...defineScenario({
    code: 'MEC101-SC0-MIRKWOOD',
    title: 'Passage Through Mirkwood',
  }),
  scenarioIndex: 0,
  pack: 'mec101',
  difficultyRating: 1,
  questCardIndices: [118, 119, 120, 121],
};

export const JourneyAlongTheAnduinScenario: InstalledScenarioMeta = {
  ...defineScenario({
    code: 'MEC101-SC1-ANDUIN',
    title: 'Journey Along the Anduin',
  }),
  scenarioIndex: 1,
  pack: 'mec101',
  difficultyRating: 4,
  questCardIndices: [122, 123, 124],
};

export const EscapeFromDolGuldurScenario: InstalledScenarioMeta = {
  ...defineScenario({
    code: 'MEC101-SC2-DOL-GULDUR',
    title: 'Escape from Dol Guldur',
  }),
  scenarioIndex: 2,
  pack: 'mec101',
  difficultyRating: 7,
  questCardIndices: [125, 126, 127],
};

export const TheOathScenario: InstalledScenarioMeta = {
  ...defineScenario({
    code: 'MEC102-SC3-THE-OATH',
    title: 'The Oath',
  }),
  scenarioIndex: 3,
  pack: 'mec102',
  difficultyRating: 3,
  questCardIndices: [139, 140, 141],
};

export const TheCavesOfNibinDumScenario: InstalledScenarioMeta = {
  ...defineScenario({
    code: 'MEC102-SC4-NIBIN-DUM',
    title: 'The Caves of Nibin-dûm',
    usesCavesDeck: false,
  }),
  scenarioIndex: 4,
  pack: 'mec102',
  difficultyRating: 5,
  questCardIndices: [142, 143, 144, 145],
};

export const INSTALLED_SCENARIOS: readonly InstalledScenarioMeta[] = [
  PassageThroughMirkwoodScenario,
  JourneyAlongTheAnduinScenario,
  EscapeFromDolGuldurScenario,
  TheOathScenario,
  TheCavesOfNibinDumScenario,
] as const;

export interface CampaignDefinition {
  readonly code: string;
  readonly title: string;
  readonly modes: {
    readonly core3: readonly (0 | 1 | 2)[];
    readonly mirkwood5: readonly (0 | 1 | 2 | 3 | 4)[];
    readonly mini2: readonly (3 | 4)[];
  };
  readonly boonCardIndices: readonly number[];
  readonly burdenCardIndices: readonly number[];
}

export const MirkwoodPathsCampaign: CampaignDefinition = {
  code: 'CAMPAIGN-MIRKWOOD-PATHS',
  title: 'Mirkwood Paths (5 Chapters: Revised Core Set + The Dark of Mirkwood)',
  modes: {
    core3: [0, 1, 2],
    mirkwood5: [0, 1, 2, 3, 4],
    mini2: [3, 4],
  },
  boonCardIndices: [131, 132, 133, 182, 183, 184, 185, 186, 187],
  burdenCardIndices: [135, 136, 137, 179, 180, 181],
};

export function registerInstalledScenarios(registry: CardRegistry): void {
  for (const sc of INSTALLED_SCENARIOS) {
    registry.registerScenario(sc);
  }
}
