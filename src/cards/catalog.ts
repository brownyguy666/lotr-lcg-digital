// Engine V2 — Strict TypeScript Card Catalog & Hydration for MEC101–MEC107 (377 Cards + 6 Starter Decks)

import { CardRegistry } from '../engine/dsl';
import {
  CardCategory,
  CardCode,
  CardDefinition,
  CardType,
  ENCOUNTER_CARD_TYPES,
  Keyword,
  PLAYER_CARD_TYPES,
  Sphere,
} from '../engine/types';

export interface RawJsonCardSource {
  readonly name?: string;
  readonly number?: number;
  readonly keywords?: string;
  readonly traits?: string;
  readonly text?: string;
  readonly shadow?: string;
  readonly flavor?: string;
  readonly illustrator?: string;
}

export interface RawJsonCard {
  readonly id?: string;
  readonly name: string;
  readonly category?: string;
  readonly type: string;
  readonly pack?: string;
  readonly sphere?: string | null;
  readonly encounter_set?: string | null;
  readonly scenario?: string | null;
  readonly cost?: number | 'X' | null;
  readonly threat_cost?: number | null;
  readonly willpower?: number | null;
  readonly attack?: number | 'X' | null;
  readonly defense?: number | 'X' | null;
  readonly hit_points?: number | null;
  readonly engagement_cost?: number | null;
  readonly threat?: number | 'X' | null;
  readonly quest_points?: number | null;
  readonly victory_points?: number | null;
  readonly traits?: readonly string[];
  readonly keywords?: readonly string[];
  readonly unique?: boolean;
  readonly copies?: number;
  readonly effect_summary?: string;
  readonly shadow_summary?: string | null;
  readonly restricted?: boolean;
  readonly ranged?: boolean;
  readonly sentinel?: boolean;
  readonly encounter?: boolean;
  readonly battle?: boolean;
  readonly valour?: boolean;
  readonly secrecy?: number;
  readonly time_x?: number;
  readonly capture_x?: number;
  readonly safe?: boolean;
  readonly guarded?: boolean;
  readonly indestructible?: boolean;
  readonly permanent?: boolean;
  readonly surge?: boolean;
  readonly doomed?: number;
  readonly source?: RawJsonCardSource;
}

export interface RawStarterDeck {
  readonly id: string;
  readonly name: string;
  readonly heroes: readonly number[];
  readonly list: readonly number[];
}

export interface RawCardsDataset {
  readonly meta?: {
    readonly starter_decks?: readonly RawStarterDeck[];
  };
  readonly cards: readonly RawJsonCard[];
}

const VALID_CARD_TYPES = new Set<string>([
  ...PLAYER_CARD_TYPES,
  ...ENCOUNTER_CARD_TYPES,
]);

const VALID_SPHERES = new Set<string>([
  'Leadership',
  'Tactics',
  'Spirit',
  'Lore',
  'Neutral',
  'Baggins',
  'Fellowship',
]);

const VALID_CATEGORIES = new Set<string>([
  'hero',
  'player',
  'encounter',
  'quest',
  'campaign',
  'boon',
  'burden',
  'token',
]);

/** Canonical `CardCode` for a numeric index in `cards.json` (e.g. `0` -> `'MEC101-000'`, `373` -> `'MEC107-373'`). */
export function cardCodeForIndex(numericId: number, pack?: string): CardCode {
  const prefix = (pack && pack !== 'core-token' ? pack : 'mec101').toUpperCase();
  return `${prefix}-${String(numericId).padStart(3, '0')}`;
}

/** Extracts the numeric index `0..N` from a canonical `CardCode` (`'MEC107-373'` -> `373`), or `null` if non-indexed. */
export function numericIndexFromCode(code: CardCode): number | null {
  const m = /-(\d{3,4})$/.exec(code);
  if (!m || m[1] === undefined) return null;
  const parsed = Number(m[1]);
  return Number.isInteger(parsed) ? parsed : null;
}

function parseKeywordsFromRaw(raw: RawJsonCard, numericId: number): {
  readonly keywords: Keyword[];
  readonly keywordValues: Record<string, number>;
} {
  const kwSet = new Set<Keyword>();
  const kwValues: Record<string, number> = {};

  if (raw.sentinel || [0, 43, 305, 311, 323, 327].includes(numericId)) kwSet.add('Sentinel');
  if (raw.ranged || [4, 16, 44, 131, 323, 329].includes(numericId)) kwSet.add('Ranged');
  if (raw.restricted || [20, 53, 54, 55, 56, 115, 116, 117, 167].includes(numericId)) {
    kwSet.add('Restricted');
  }
  if ([133, 137, 182, 183, 184, 185].includes(numericId) || raw.permanent) kwSet.add('Permanent');
  if (raw.encounter || numericId === 323) kwSet.add('Encounter');
  if (raw.battle || numericId === 340) kwSet.add('Battle');
  if (raw.valour) kwSet.add('Valour');
  if (raw.safe) kwSet.add('Safe');
  if (raw.guarded) kwSet.add('Guarded');
  if (raw.indestructible) kwSet.add('Indestructible');
  if (raw.surge) kwSet.add('Surge');
  if (typeof raw.doomed === 'number' && raw.doomed > 0) {
    kwSet.add('Doomed');
    kwValues['Doomed'] = raw.doomed;
  }
  if (typeof raw.time_x === 'number' && raw.time_x > 0) {
    kwSet.add('Time');
    kwValues['Time'] = raw.time_x;
  }
  if (typeof raw.capture_x === 'number' && raw.capture_x > 0) {
    kwSet.add('Capture');
    kwValues['Capture'] = raw.capture_x;
  }
  if (typeof raw.secrecy === 'number') {
    kwSet.add('Secrecy');
    kwValues['Secrecy'] = raw.secrecy;
  }
  if ((raw.victory_points ?? 0) > 0) {
    kwSet.add('Victory');
    kwValues['Victory'] = raw.victory_points ?? 0;
  }
  if ([92, 104, 113, 136, 159, 180, 181, 323].includes(numericId)) kwSet.add('Surge');
  if ([110, 113, 163, 180].includes(numericId)) {
    kwSet.add('Doomed');
    kwValues['Doomed'] = 1;
  }

  const rawKwText = `${(raw.keywords ?? []).join(' ')} ${raw.source?.keywords ?? ''}`;
  if (/\bSurge\b/i.test(rawKwText)) kwSet.add('Surge');
  if (/\bPeril\b/i.test(rawKwText)) kwSet.add('Peril');
  if (/\bSiege\b/i.test(rawKwText)) kwSet.add('Siege');
  if (/\bBattle\b/i.test(rawKwText)) kwSet.add('Battle');
  if (/\bIndestructible\b/i.test(rawKwText)) kwSet.add('Indestructible');
  if (/\bGuarded\b/i.test(rawKwText)) kwSet.add('Guarded');
  if (/\bDeep\b/i.test(rawKwText)) kwSet.add('Deep');

  const doomedMatch = /\bDoomed\s+(\d+)/i.exec(rawKwText);
  if (doomedMatch && doomedMatch[1] !== undefined) {
    kwSet.add('Doomed');
    kwValues['Doomed'] = Number(doomedMatch[1]);
  }
  const timeMatch = /\bTime\s+(\d+)/i.exec(rawKwText);
  if (timeMatch && timeMatch[1] !== undefined) {
    kwSet.add('Time');
    kwValues['Time'] = Number(timeMatch[1]);
  }

  return { keywords: [...kwSet], keywordValues: kwValues };
}

function asNum(v: number | 'X' | null | undefined): number | undefined {
  return typeof v === 'number' ? v : undefined;
}

/** Converts a single raw `cards.json` entry into a strict `CardDefinition`. */
export function normalizeRawCard(raw: RawJsonCard, numericId: number): CardDefinition {
  if (!VALID_CARD_TYPES.has(raw.type)) {
    throw new Error(`Card #${numericId} (${raw.name}) has unsupported CardType '${raw.type}'`);
  }
  const cardType = raw.type as CardType;
  const sphere: Sphere | undefined =
    raw.sphere && VALID_SPHERES.has(raw.sphere) ? (raw.sphere as Sphere) : undefined;
  const category: CardCategory | undefined =
    raw.category && VALID_CATEGORIES.has(raw.category) ? (raw.category as CardCategory) : undefined;

  const pack = raw.pack ?? 'mec101';
  const code = cardCodeForIndex(numericId, pack);
  const { keywords, keywordValues } = parseKeywordsFromRaw(raw, numericId);

  return {
    code,
    numericId,
    pack,
    title: raw.name,
    type: cardType,
    category,
    sphere,
    unique: Boolean(raw.unique),
    copies: raw.copies ?? 3,
    traits: raw.traits ? [...raw.traits] : [],
    keywords,
    keywordValues,
    threatCost: asNum(raw.threat_cost),
    resourceCost: asNum(raw.cost),
    engagementCost: asNum(raw.engagement_cost),
    willpower: asNum(raw.willpower),
    attack: asNum(raw.attack),
    defense: asNum(raw.defense),
    hitPoints: asNum(raw.hit_points),
    threat: asNum(raw.threat),
    questPoints: asNum(raw.quest_points),
    victoryPoints: asNum(raw.victory_points),
    dynamicCostX: raw.cost === 'X',
    dynamicAttackX: raw.attack === 'X',
    dynamicDefenseX: raw.defense === 'X',
    dynamicThreatX: raw.threat === 'X',
    effectSummary: raw.effect_summary,
  };
}

export type CardPatchMap = Readonly<Record<number, Partial<CardDefinition>>>;

/**
 * Builds a complete `CardRegistry` containing all 377 cards (`MEC101–MEC107`),
 * merging declarative expansion rules (`mec101`, `mec102`, `mec103_106`, `mec107`).
 */
export function hydrateCatalogRegistry(
  dataset: RawCardsDataset,
  patchMaps: readonly CardPatchMap[],
  targetRegistry: CardRegistry = new CardRegistry()
): {
  readonly registry: CardRegistry;
  readonly codeByIndex: ReadonlyMap<number, CardCode>;
  readonly indexByCode: ReadonlyMap<CardCode, number>;
} {
  const mergedPatches = new Map<number, Partial<CardDefinition>>();
  for (const pm of patchMaps) {
    for (const [key, patch] of Object.entries(pm)) {
      const idx = Number(key);
      const prev = mergedPatches.get(idx);
      mergedPatches.set(idx, prev ? { ...prev, ...patch } : patch);
    }
  }

  const codeByIndex = new Map<number, CardCode>();
  const indexByCode = new Map<CardCode, number>();

  dataset.cards.forEach((raw, idx) => {
    const base = normalizeRawCard(raw, idx);
    const patch = mergedPatches.get(idx);
    const finalDef: CardDefinition = patch
      ? {
          ...base,
          ...patch,
          keywords: patch.keywords
            ? [...new Set([...(base.keywords ?? []), ...patch.keywords])]
            : base.keywords,
          traits: patch.traits ?? base.traits,
        }
      : base;

    targetRegistry.registerCard(finalDef);
    codeByIndex.set(idx, finalDef.code);
    indexByCode.set(finalDef.code, idx);
  });

  return { registry: targetRegistry, codeByIndex, indexByCode };
}
