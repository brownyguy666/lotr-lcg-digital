// Engine V2 — Declarative TypeScript Card Rules for MEC101 (Revised Core Set, #0–#138)

import { Effects } from '../engine/dsl';
import { CardPatchMap } from './catalog';
import { cardIdx, entityHasEffectiveTrait } from './helpers';

export const MEC101_CARD_PATCHES: CardPatchMap = {
  // #0 Aragorn (Leadership Hero) — Sentinel; Response: After committing to quest, spend 1 resource to ready
  0: {
    keywords: ['Sentinel'],
    triggers: [
      {
        id: 'aragorn-quest-ready',
        kind: 'Response',
        timing: 'AFTER_INTENT_RESOLVED',
        condition: ({ self, event }) =>
          event.type === 'COMMIT_CHARACTER' &&
          event.entityId === self.entityId &&
          self.exhausted &&
          self.resources >= 1,
        resolve: ({ self }) => [
          { type: 'SPEND_RESOURCES', entityId: self.entityId, amount: 1, origin: 'player' },
          Effects.ready(self.entityId, 'player'),
        ],
      },
    ],
  },

  // #3 Gimli (Tactics Hero) — Gets +1 Attack for each damage token on him
  3: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ self }) => ({ attackDelta: self.damage }),
      },
    ],
  },

  // #4 Legolas (Tactics Hero) — Ranged
  4: {
    keywords: ['Ranged'],
  },

  // #8 Dúnhere (Spirit Hero) — +1 Attack when attacking an enemy in the Staging Area
  8: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state }) => {
          const targetId = state.combatTargetEnemyId;
          const inStaging =
            targetId !== null && state.sharedZones.StagingArea.includes(targetId);
          return inStaging ? { attackDelta: 1 } : {};
        },
      },
    ],
  },

  // #10 Glorfindel (Lore Hero) — Action: Pay 1 resource from pool to heal 1 damage on any character
  10: {
    actions: [
      {
        id: 'glorfindel-heal',
        label: 'Bayar 1 bekal Glorfindel untuk memulihkan 1 luka karakter',
        condition: (state, self) =>
          self.resources >= 1 &&
          Object.values(state.entities).some((e) => e.damage > 0 && e.owner !== null),
        execute: (state, self) => {
          const wounded = Object.values(state.entities).find(
            (e) => e.damage > 0 && e.owner !== null
          );
          if (!wounded) return [];
          return [
            { type: 'SPEND_RESOURCES', entityId: self.entityId, amount: 1, origin: 'player' },
            Effects.healDamage(wounded.entityId, 1, 'player'),
          ];
        },
      },
    ],
  },

  // #11 Beravor (Lore Hero) — Action: Exhaust Beravor to choose a player to draw 2 cards
  11: {
    actions: [
      {
        id: 'beravor-draw-2',
        label: 'Lelahkan Beravor untuk menarik 2 kartu',
        condition: (_state, self) => !self.exhausted,
        execute: (_state, self, seat) => [
          Effects.exhaust(self.entityId, 'player'),
          Effects.drawCards(seat, 2, 'player'),
        ],
      },
    ],
  },

  // #13 Faramir (Leadership Ally) — Action: Exhaust Faramir to give each character controlled by a player +1 Willpower until end of phase
  13: {
    actions: [
      {
        id: 'faramir-willpower-boost',
        label: 'Lelahkan Faramir untuk memberi +1 Tekad ke seluruh karakter pemain ini sampai akhir fase',
        condition: (_state, self) => !self.exhausted,
        execute: (state, self, seat) => {
          const chars = state.seats[seat]?.zones.PlayArea ?? [];
          return [
            Effects.exhaust(self.entityId, 'player'),
            Effects.lastingEffect(
              'Faramir +1 Willpower',
              'EndOfPhase',
              { willpowerDelta: 1 },
              { entityIds: [...chars] },
              self.entityId
            ),
          ];
        },
      },
    ],
  },

  // #19 Steward of Gondor — Attach to a Hero. Attached hero gains Gondor trait. Action: Exhaust to add 2 resources
  19: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addTraits: ['Gondor'] }),
      },
    ],
    actions: [
      {
        id: 'steward-add-2-res',
        label: 'Lelahkan Steward of Gondor untuk menambah 2 bekal pada Hero terpasang',
        condition: (_state, self) => !self.exhausted && self.zone.scope === 'attached',
        execute: (_state, self) =>
          self.zone.scope === 'attached'
            ? [
                Effects.exhaust(self.entityId, 'player'),
                Effects.addResources(self.zone.hostId, 2, 'player'),
              ]
            : [],
      },
    ],
  },

  // #20 Celebrían's Stone — Restricted. Attached hero gets +2 Willpower (and Spirit resource icon if Aragorn)
  20: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: (_ctx, candidate) =>
          cardIdx(candidate) === 0 || cardIdx(candidate) === 304
            ? { addSpheres: ['Spirit'] }
            : {},
      },
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 2 }),
      },
    ],
  },

  // #32 Forest Snare — Attached enemy cannot attack
  32: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        whileAttached: true,
        apply: () => ({ addRestrictions: ['CANNOT_ATTACK'] }),
      },
    ],
  },

  // #34 Dark Knowledge — Attached hero gets -1 Willpower
  34: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: -1 }),
      },
    ],
  },

  // #53 Blade of Gondolin — Restricted. +1 Attack when attacking an Orc
  53: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: ({ state }) => {
          const foeId = state.combatTargetEnemyId;
          if (foeId === null) return {};
          const foe = state.entities[foeId];
          if (!foe) return {};
          return entityHasEffectiveTrait(state, foe, 'Orc') ? { attackDelta: 1 } : {};
        },
      },
    ],
  },

  // #54 Citadel Plate — Restricted. Attached hero gets +4 Hit Points
  54: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ hitPointsDelta: 4 }),
      },
    ],
  },

  // #55 Dwarven Axe — Restricted. Attached hero gets +1 Attack (+2 Attack instead if Dwarf)
  55: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: ({ state }, candidate) => ({
          attackDelta: entityHasEffectiveTrait(state, candidate, 'Dwarf') ? 2 : 1,
        }),
      },
    ],
  },

  // #56 Horn of Gondor — Restricted
  56: {
    keywords: ['Restricted'],
  },

  // #64 A Test of Will — Response: Cancel the "When Revealed" effects of a card just revealed from the encounter deck
  64: {
    triggers: [
      {
        id: 'test-of-will-cancel',
        kind: 'Response',
        timing: 'WHEN_REVEALED_EFFECT_WOULD_RESOLVE',
        activeZones: ['Hand'],
        resourceCost: 1,
        discardSelfFromHand: true,
        condition: ({ event }) => event.type === 'WHEN_REVEALED_EFFECT' && !event.uncancelable,
        resolve: () => [],
      },
    ],
  },

  // #69 The Favor of the Lady — Attached hero gets +1 Willpower
  69: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #70 Power in the Earth — Attached location gets -1 Threat
  70: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ threatDelta: -1 }),
      },
    ],
  },

  // #71 Unexpected Courage — Action: Exhaust Unexpected Courage to ready attached hero
  71: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    actions: [
      {
        id: 'unexpected-courage-ready',
        label: 'Lelahkan Unexpected Courage untuk menyiapkan Hero terpasang',
        condition: (state, self) =>
          !self.exhausted &&
          self.zone.scope === 'attached' &&
          Boolean(state.entities[self.zone.hostId]?.exhausted),
        execute: (_state, self) =>
          self.zone.scope === 'attached'
            ? [
                Effects.exhaust(self.entityId, 'player'),
                Effects.ready(self.zone.hostId, 'player'),
              ]
            : [],
      },
    ],
  },

  // #81 Chieftain Ufthak — Gets +2 Attack for each resource token on him
  81: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ self }) => ({ attackDelta: 2 * self.resources }),
      },
    ],
  },

  // #86 Enchanted Stream — While Enchanted Stream is the active location, players cannot draw cards
  86: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        appliesTo: ({ state, self }, candidate) =>
          self.zone.scope === 'shared' &&
          self.zone.zone === 'ActiveLocation' &&
          candidate.controller !== null,
        apply: () => ({ addRestrictions: ['CANNOT_DRAW_CARDS'] }),
      },
    ],
  },

  // #109 Nazgûl of Dol Guldur — Cannot have attachments
  109: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_ATTACHMENTS'] }),
      },
    ],
  },

  // #115 Gandalf's Map — Restricted. Attached hero cannot attack or defend
  115: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        whileAttached: true,
        apply: () => ({ addRestrictions: ['CANNOT_ATTACK', 'CANNOT_DEFEND'] }),
      },
    ],
  },

  // #116 Dungeon Torch, #117 Shadow Key — Restricted Objectives
  116: { keywords: ['Restricted'] },
  117: { keywords: ['Restricted'] },
};
