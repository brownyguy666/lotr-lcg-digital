// @lotr/content — Typed Card & Pack Schemas + Pure Headless Dataset Validator
// Strictly bottom-most layer in `client -> cards -> engine -> content`: imports NOTHING from engine, cards, or client.

export type ContentPackId =
  | 'mec101'
  | 'mec102'
  | 'mec103'
  | 'mec104'
  | 'mec105'
  | 'mec106'
  | 'mec107'
  | 'mec108'
  | 'mec109'
  | 'mec110';

export interface RawCardSourceText {
  readonly number?: string | number;
  readonly name?: string;
  readonly traits?: string;
  readonly keywords?: string;
  readonly text?: string;
  readonly shadow?: string;
  readonly flavor?: string;
  readonly illustrator?: string;
  readonly clarify?: string;
}

export interface RawContentCardRecord {
  readonly id?: string;
  readonly name: string;
  readonly type: string;
  readonly category?: string;
  readonly pack?: string;
  readonly sphere?: string | null;
  readonly scenario?: string | null;
  readonly unique?: boolean;
  readonly cost?: number | 'X' | null;
  readonly threat_cost?: number | null;
  readonly engagement_cost?: number | null;
  readonly willpower?: number | null;
  readonly attack?: number | 'X' | null;
  readonly defense?: number | 'X' | null;
  readonly hit_points?: number | null;
  readonly threat?: number | 'X' | null;
  readonly quest_points?: number | null;
  readonly victory_points?: number | null;
  readonly time_x?: number;
  readonly capture_x?: number;
  readonly hide_x?: number;
  readonly archery?: number | 'X';
  readonly toughness?: number;
  readonly secrecy?: number;
  readonly copies?: number;
  readonly traits?: readonly string[];
  readonly keywords?: readonly string[];
  readonly encounter_set?: string | null;
  readonly restricted?: boolean;
  readonly ranged?: boolean;
  readonly sentinel?: boolean;
  readonly valour?: boolean;
  readonly battle?: boolean;
  readonly siege?: boolean;
  readonly encounter?: boolean;
  readonly safe?: boolean;
  readonly guarded?: boolean;
  readonly indestructible?: boolean;
  readonly permanent?: boolean;
  readonly peril?: boolean;
  readonly clue?: boolean;
  readonly surge?: boolean;
  readonly doomed?: number;
  readonly immune_player?: boolean;
  readonly effect_summary?: string;
  readonly shadow_summary?: string | null;
  readonly notes?: string | null;
  readonly source?: RawCardSourceText;
}

export interface RawScenarioDeckEntry {
  readonly quests?: readonly number[];
  readonly normal?: readonly (readonly [number, number])[];
  readonly easy_remove?: readonly (readonly [number, number])[];
}

export interface RawStarterDeckRecord {
  readonly id: string;
  readonly name: string;
  readonly sphere?: string;
  readonly heroes: readonly number[];
  readonly list: readonly number[];
}

export interface RawContentMeta {
  readonly set?: string;
  readonly total_cards?: number;
  readonly unique_cards?: number;
  readonly encounter_decks?: Readonly<Record<string, RawScenarioDeckEntry>>;
  readonly starter_decks?: readonly RawStarterDeckRecord[];
}

export interface RawCardsDataset {
  readonly meta?: RawContentMeta;
  readonly cards: readonly RawContentCardRecord[];
}

export interface ContentPackFile {
  readonly id: ContentPackId;
  readonly code: string;
  readonly name: string;
  readonly cards: readonly RawContentCardRecord[];
}

export function validateContentDataset(dataset: RawCardsDataset): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!Array.isArray(dataset.cards) || dataset.cards.length === 0) {
    errors.push('Dataset cards array must be non-empty');
    return { valid: false, errors };
  }
  dataset.cards.forEach((card, idx) => {
    if (!card.name || typeof card.name !== 'string') {
      errors.push(`Card #${idx} is missing a valid name`);
    }
    if (!card.type || typeof card.type !== 'string') {
      errors.push(`Card #${idx} (${card.name || '?'}) is missing a valid type`);
    }
  });
  for (const [scName, deck] of Object.entries(dataset.meta?.encounter_decks ?? {})) {
    for (const qIdx of deck.quests ?? []) {
      if (qIdx < 0 || qIdx >= dataset.cards.length) {
        errors.push(`Scenario "${scName}" quest index ${qIdx} out of bounds`);
      }
    }
  }
  for (const sd of dataset.meta?.starter_decks ?? []) {
    if (sd.heroes.length !== 3) {
      errors.push(`Starter deck "${sd.name}" must have 3 heroes`);
    }
    if (sd.list.length < 50) {
      errors.push(`Starter deck "${sd.name}" must have at least 50 cards`);
    }
  }
  return { valid: errors.length === 0, errors };
}
