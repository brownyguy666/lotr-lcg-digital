// Engine V2 — Declarative TypeScript Scenario & Campaign Registry (`MEC101` + `MEC102` 5-Chapter Mirkwood Paths)

import { CardRegistry, defineScenario } from '../engine/dsl';
import { ScenarioDefinition } from '../engine/types';

export interface InstalledScenarioMeta extends ScenarioDefinition {
  readonly scenarioIndex: number;
  readonly pack: 'mec101' | 'mec102' | 'mec108' | 'mec109';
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

export const IntrudersInChetwoodScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC5-CHETWOOD', title: 'Intruders in Chetwood' }),
  scenarioIndex: 5,
  pack: 'mec108',
  difficultyRating: 6,
  questCardIndices: [377],
};

export const TheWeatherHillsScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC6-WEATHER-HILLS', title: 'The Weather Hills' }),
  scenarioIndex: 6,
  pack: 'mec108',
  difficultyRating: 5,
  questCardIndices: [378, 379],
};

export const DeadmensDikeScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC7-DEADMENS-DIKE', title: "Deadmen's Dike" }),
  scenarioIndex: 7,
  pack: 'mec108',
  difficultyRating: 7,
  questCardIndices: [380, 381],
};

export const TheWastesOfEriadorScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC8-WASTES-ERIADOR', title: 'The Wastes of Eriador' }),
  scenarioIndex: 8,
  pack: 'mec108',
  difficultyRating: 7,
  questCardIndices: [382, 383, 384],
};

export const EscapeFromMountGramScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC9-MOUNT-GRAM', title: 'Escape from Mount Gram' }),
  scenarioIndex: 9,
  pack: 'mec108',
  difficultyRating: 4,
  questCardIndices: [385, 386, 387],
};

export const AcrossTheEttenmoorsScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC10-ETTENMOORS', title: 'Across the Ettenmoors' }),
  scenarioIndex: 10,
  pack: 'mec108',
  difficultyRating: 4,
  questCardIndices: [388, 389, 390],
};

export const TheTreacheryOfRhudaurScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC11-RHUDAUR', title: 'The Treachery of Rhudaur' }),
  scenarioIndex: 11,
  pack: 'mec108',
  difficultyRating: 6,
  questCardIndices: [391, 392],
};

export const TheBattleOfCarnDumScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC12-CARN-DUM', title: 'The Battle of Carn Dûm' }),
  scenarioIndex: 12,
  pack: 'mec108',
  difficultyRating: 9,
  questCardIndices: [393, 394],
};

export const TheDreadRealmScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC108-SC13-DREAD-REALM', title: 'The Dread Realm' }),
  scenarioIndex: 13,
  pack: 'mec108',
  difficultyRating: 8,
  questCardIndices: [395, 396, 397],
};

export const AShadowOfThePastScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC14-SHADOW-OF-THE-PAST', title: 'A Shadow of the Past' }),
  scenarioIndex: 14,
  pack: 'mec109',
  difficultyRating: 4,
  questCardIndices: [605, 606, 607],
};

export const AKnifeInTheDarkScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC15-KNIFE-IN-THE-DARK', title: 'A Knife in the Dark' }),
  scenarioIndex: 15,
  pack: 'mec109',
  difficultyRating: 6,
  questCardIndices: [626, 627, 628],
};

export const FlightToTheFordScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC16-FLIGHT-TO-THE-FORD', title: 'Flight to the Ford' }),
  scenarioIndex: 16,
  pack: 'mec109',
  difficultyRating: 7,
  questCardIndices: [645, 646],
};

export const TheRingGoesSouthScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC17-RING-GOES-SOUTH', title: 'The Ring Goes South' }),
  scenarioIndex: 17,
  pack: 'mec109',
  difficultyRating: 6,
  questCardIndices: [664, 665, 666, 667],
};

export const JourneyInTheDarkScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC18-JOURNEY-IN-THE-DARK', title: 'Journey in the Dark' }),
  scenarioIndex: 18,
  pack: 'mec109',
  difficultyRating: 8,
  questCardIndices: [689, 690, 691],
};

export const BreakingOfTheFellowshipScenario: InstalledScenarioMeta = {
  ...defineScenario({ code: 'MEC109-SC19-BREAKING-FELLOWSHIP', title: 'Breaking of the Fellowship' }),
  scenarioIndex: 19,
  pack: 'mec109',
  difficultyRating: 8,
  questCardIndices: [714, 715, 716, 717, 718, 719, 720],
};

export const INSTALLED_SCENARIOS: readonly InstalledScenarioMeta[] = [
  PassageThroughMirkwoodScenario,
  JourneyAlongTheAnduinScenario,
  EscapeFromDolGuldurScenario,
  TheOathScenario,
  TheCavesOfNibinDumScenario,
  IntrudersInChetwoodScenario,
  TheWeatherHillsScenario,
  DeadmensDikeScenario,
  TheWastesOfEriadorScenario,
  EscapeFromMountGramScenario,
  AcrossTheEttenmoorsScenario,
  TheTreacheryOfRhudaurScenario,
  TheBattleOfCarnDumScenario,
  TheDreadRealmScenario,
  AShadowOfThePastScenario,
  AKnifeInTheDarkScenario,
  FlightToTheFordScenario,
  TheRingGoesSouthScenario,
  JourneyInTheDarkScenario,
  BreakingOfTheFellowshipScenario,
] as const;

export interface CampaignDefinition {
  readonly code: string;
  readonly title: string;
  readonly modes: {
    readonly core3: readonly (0 | 1 | 2)[];
    readonly mirkwood5: readonly (0 | 1 | 2 | 3 | 4)[];
    readonly mini2: readonly (3 | 4)[];
    readonly angmar9: readonly (5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13)[];
    readonly fellowship6: readonly (14 | 15 | 16 | 17 | 18 | 19)[];
  };
  readonly boonCardIndices: readonly number[];
  readonly burdenCardIndices: readonly number[];
}

export const MirkwoodPathsCampaign: CampaignDefinition = {
  code: 'CAMPAIGN-MIRKWOOD-PATHS',
  title: 'Mirkwood Paths, Angmar Awakened & The Fellowship of the Ring (MEC101–MEC109)',
  modes: {
    core3: [0, 1, 2],
    mirkwood5: [0, 1, 2, 3, 4],
    mini2: [3, 4],
    angmar9: [5, 6, 7, 8, 9, 10, 11, 12, 13],
    fellowship6: [14, 15, 16, 17, 18, 19],
  },
  boonCardIndices: [131, 132, 133, 182, 183, 184, 185, 186, 187, 540, 545, 546, 547, 548, 549, 551, 556, 560, 561, 562, 563, 564, 565, 569, 570, 571, 573, 574, 575, 576, 621, 622, 640, 641, 642, 643, 683, 684, 685, 686, 737, 738, 739, 740],
  burdenCardIndices: [135, 136, 137, 179, 180, 181, 541, 542, 544, 552, 553, 554, 557, 559, 567, 623, 624, 658, 659, 660, 661, 662, 687, 709, 710, 711, 712, 741, 742],
};

export function registerInstalledScenarios(registry: CardRegistry): void {
  for (const sc of INSTALLED_SCENARIOS) {
    registry.registerScenario(sc);
  }
}
