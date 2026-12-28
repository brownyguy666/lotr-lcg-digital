// Engine V2 — Declarative TypeScript Card Rules for MEC101 (Revised Core Set, #0–#138)
// Uses pure `ctx.l2(...)` snapshots & serializable interactive prompts (`Effects.promptTarget` / `Effects.promptChoice`).

import { Effects } from '../engine/dsl';
import { getActiveSeatsClockwise, getEffectiveCard, isSeatRestricted } from '../engine/layers';
import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import { isCharacterType } from './helpers';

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
          Effects.spendResources(self.entityId, 1, 'player'),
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

  // #10 Glorfindel (Lore Hero) — Action: Pay 1 resource from pool to heal 1 damage on ANY chosen character!
  10: {
    actions: [
      {
        id: 'glorfindel-heal',
        label: 'Bayar 1 bekal Glorfindel untuk memilih & memulihkan 1 luka karakter mana pun',
        condition: (state, self, _seat, registry) =>
          self.resources >= 1 &&
          Object.values(state.entities).some((e) => {
            if (!isEntityInPlay(e) || e.damage <= 0) return false;
            const eff = getEffectiveCard(state, registry, e.entityId);
            return (
              isCharacterType(eff.effectiveType) &&
              !eff.restrictions.has('CANNOT_HEAL') &&
              !eff.restrictions.has('IMMUNE_TO_PLAYER_CARD_EFFECTS')
            );
          }),
        execute: (state, self, seat, registry) => {
          const candidates = Object.values(state.entities)
            .filter((e) => {
              if (!isEntityInPlay(e) || e.damage <= 0) return false;
              const eff = getEffectiveCard(state, registry, e.entityId);
              return isCharacterType(eff.effectiveType);
            })
            .map((e) => e.entityId);
          return [
            Effects.spendResources(self.entityId, 1, 'player'),
            Effects.promptTarget({
              sourceEntityId: self.entityId,
              handlerId: 'glorfindel-heal-target',
              seat,
              title: 'Glorfindel — Pilih Karakter Terluka',
              description: 'Pilih 1 karakter di meja untuk dipulihkan 1 luka.',
              candidateEntityIds: candidates,
              filterForIntent: 'HEAL_DAMAGE',
              origin: 'player',
            }),
          ];
        },
      },
    ],
    promptHandlers: {
      'glorfindel-heal-target': ({ selectedEntityId }) =>
        selectedEntityId !== undefined ? [Effects.healDamage(selectedEntityId, 1, 'player')] : [],
    },
  },

  // #11 Beravor (Lore Hero) — Action: Exhaust Beravor to CHOOSE A PLAYER to draw 2 cards!
  11: {
    actions: [
      {
        id: 'beravor-draw-2',
        label: 'Lelahkan Beravor untuk memilih pemain yang menarik 2 kartu',
        condition: (state, self, _seat, registry) =>
          !self.exhausted &&
          getActiveSeatsClockwise(state, state.firstPlayer).some(
            (sid) => !isSeatRestricted(state, registry, sid, 'CANNOT_DRAW_CARDS')
          ),
        execute: (state, self, seat, registry) => {
          const eligibleSeats = getActiveSeatsClockwise(state, state.firstPlayer).filter(
            (sid) => !isSeatRestricted(state, registry, sid, 'CANNOT_DRAW_CARDS')
          );
          if (eligibleSeats.length === 1) {
            return [
              Effects.exhaust(self.entityId, 'player'),
              Effects.drawCards(eligibleSeats[0]!, 2, 'player'),
            ];
          }
          return [
            Effects.exhaust(self.entityId, 'player'),
            Effects.promptChoice({
              sourceEntityId: self.entityId,
              handlerId: 'beravor-choose-seat',
              seat,
              title: 'Beravor — Pilih Pemain',
              description: 'Pilih pemain yang akan menarik 2 kartu.',
              choices: eligibleSeats.map((sid) => ({
                choiceId: `seat-${sid}`,
                label: `Pemain ${sid + 1} menarik 2 kartu`,
                targetSeat: sid,
              })),
            }),
          ];
        },
      },
    ],
    promptHandlers: {
      'beravor-choose-seat': ({ selectedSeat, seat }) => [
        Effects.drawCards(selectedSeat ?? seat, 2, 'player'),
      ],
    },
  },

  // #13 Faramir (Leadership Ally) — Action: Exhaust Faramir to choose a player; each character controlled by that player gets +1 Willpower until end of phase
  13: {
    actions: [
      {
        id: 'faramir-willpower-boost',
        label: 'Lelahkan Faramir untuk memilih pemain (+1 Tekad ke seluruh karakternya sampai akhir fase)',
        condition: (_state, self) => !self.exhausted,
        execute: (state, self, seat) => {
          const activeSeats = getActiveSeatsClockwise(state, state.firstPlayer);
          if (activeSeats.length <= 1) {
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
          }
          return [
            Effects.exhaust(self.entityId, 'player'),
            Effects.promptChoice({
              sourceEntityId: self.entityId,
              handlerId: 'faramir-choose-seat',
              seat,
              title: 'Faramir — Pilih Pemain',
              description: 'Seluruh karakter yang dikendalikan pemain terpilih mendapat +1 Tekad sampai akhir fase.',
              choices: activeSeats.map((sid) => ({
                choiceId: `seat-${sid}`,
                label: `Pemain ${sid + 1}`,
                targetSeat: sid,
              })),
            }),
          ];
        },
      },
    ],
    promptHandlers: {
      'faramir-choose-seat': ({ state, self, selectedSeat, seat }) => {
        const targetSeat = selectedSeat ?? seat;
        const chars = state.seats[targetSeat]?.zones.PlayArea ?? [];
        return [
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

  // #20 Celebrían's Stone — Restricted. Attached hero gets +2 Willpower (and Spirit resource icon if Aragorn by title!)
  20: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: (ctx, candidate) =>
          ctx.registry.getCard(candidate.code)?.title === 'Aragorn'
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
    canAttachTo: (_state, _self, target) =>
      target.effectiveType === 'Enemy' &&
      state_isEngagedCheck(_state, target.entityId),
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

  // #48 Feint — Combat Action: Choose an enemy engaged with a player. That enemy cannot attack that player this phase.
  48: {
    onPlay: (state, self, seat, registry) => {
      const engagedEnemies = Object.values(state.entities)
        .filter((e) => {
          if (e.zone.scope !== 'seat' || e.zone.zone !== 'EngagementArea') return false;
          const eff = getEffectiveCard(state, registry, e.entityId);
          return eff.effectiveType === 'Enemy' && !eff.restrictions.has('IMMUNE_TO_PLAYER_CARD_EFFECTS');
        })
        .map((e) => e.entityId);
      if (engagedEnemies.length === 0) return [];
      return [
        Effects.promptTarget({
          sourceEntityId: self.entityId,
          handlerId: 'feint-target',
          seat,
          title: 'Feint — Pilih Musuh Terlibat',
          description: 'Musuh terpilih tidak dapat menyerang pada fase pertempuran ini.',
          candidateEntityIds: engagedEnemies,
          origin: 'player',
        }),
      ];
    },
    promptHandlers: {
      'feint-target': ({ self, selectedEntityId }) =>
        selectedEntityId !== undefined
          ? [
              Effects.lastingEffect(
                'Feint: Cannot Attack',
                'EndOfPhase',
                { addRestrictions: ['CANNOT_ATTACK'] },
                { entityIds: [selectedEntityId] },
                self.entityId
              ),
            ]
          : [],
    },
  },

  // #53 Blade of Gondolin — Restricted. +1 Attack when attacking an Orc (via pure `ctx.l2(foe).traits.has('Orc')`!)
  53: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx) => {
          const foeId = ctx.state.combatTargetEnemyId;
          if (foeId === null || !ctx.state.entities[foeId]) return {};
          return ctx.l2(foeId).traits.has('Orc') ? { attackDelta: 1 } : {};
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

  // #55 Dwarven Axe — Restricted. Attached hero gets +1 Attack (+2 Attack instead if Dwarf via `ctx.l2`!)
  55: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => ({
          attackDelta: ctx.l2(candidate).traits.has('Dwarf') ? 2 : 1,
        }),
      },
    ],
  },

  // #56 Horn of Gondor — Restricted
  56: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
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
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Location',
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
        appliesTo: ({ self }, candidate) =>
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

function state_isEngagedCheck(state: import('../engine/types').GameState, entityId: number): boolean {
  const ent = state.entities[entityId];
  return Boolean(ent && ent.zone.scope === 'seat' && ent.zone.zone === 'EngagementArea');
}
