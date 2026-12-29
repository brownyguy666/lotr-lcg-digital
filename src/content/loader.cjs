'use strict';
const fs = require('node:fs');
const path = require('node:path');

const PACK_ORDER = [
  'mec101',
  'mec102',
  'mec103',
  'mec104',
  'mec105',
  'mec106',
  'mec107',
  'mec108',
  'mec109',
  'mec110',
];

let cachedDataset = null;

function loadContentDataset(options = {}) {
  if (cachedDataset && !options.fresh) return cachedDataset;

  const contentDir = __dirname;
  const meta = JSON.parse(fs.readFileSync(path.join(contentDir, 'meta.json'), 'utf8'));
  const cards = [];
  const packRanges = {};

  for (const packId of PACK_ORDER) {
    const packPath = path.join(contentDir, 'packs', `${packId}.json`);
    const packData = JSON.parse(fs.readFileSync(packPath, 'utf8'));
    if (!packData || packData.id !== packId || !Array.isArray(packData.cards)) {
      throw new Error(`Invalid content pack schema in ${packPath}`);
    }
    const startIndex = cards.length;
    for (const card of packData.cards) {
      if (!card || typeof card.name !== 'string' || typeof card.type !== 'string') {
        throw new Error(`Malformed card entry in pack ${packId}`);
      }
      cards.push(card);
    }
    packRanges[packId] = {
      id: packId,
      name: packData.name,
      count: packData.cards.length,
      startIndex,
      endIndex: cards.length - 1,
    };
  }

  // Validate encounter_decks sets & starter_decks references against assembled card pool
  const knownEncounterSets = new Set(cards.map(c => c.encounter_set).filter(Boolean));
  for (const [scName, deckDef] of Object.entries(meta.encounter_decks || {})) {
    for (const setName of [...(deckDef.sets || []), ...(deckDef.extra_sets || [])]) {
      if (!knownEncounterSets.has(setName)) {
        throw new Error(`Scenario "${scName}" references unknown encounter_set "${setName}"`);
      }
    }
  }
  for (const sd of meta.starter_decks || []) {
    for (const idx of [...(sd.heroes || []), ...(sd.list || [])]) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= cards.length) {
        throw new Error(`Starter deck "${sd.name}" references out-of-range card index ${idx}`);
      }
    }
  }

  const dataset = {
    meta: {
      ...meta,
      unique_cards: cards.length,
    },
    cards,
  };

  Object.defineProperty(dataset, 'packRanges', {
    value: packRanges,
    enumerable: false,
  });

  cachedDataset = dataset;
  return dataset;
}

module.exports = {
  PACK_ORDER,
  loadContentDataset,
};
