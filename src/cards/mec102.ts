// Engine V2 — Declarative TypeScript Card Rules for MEC102 (The Dark of Mirkwood, #139–#189)
// Pure `ctx.l2(...)` queries with zero hardcoded trait/type ID lists.

import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import {
  getActiveQuestNumericId,
  getActiveQuestProgress,
  getActiveQuestStageNumber,
} from './helpers';

export const MEC102_CARD_PATCHES: CardPatchMap = {
  // #146 Spiders of Mirkwood — While engaged, gets +1 Attack for each exhausted character controlled by engaged player
  146: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state, self }) => {
          if (self.zone.scope !== 'seat' || self.zone.zone !== 'EngagementArea') return {};
          const seat = state.seats[self.zone.seat];
          if (!seat) return {};
          const exhaustedCount = seat.zones.PlayArea.filter(
            (eid) => state.entities[eid]?.exhausted
          ).length;
          return { attackDelta: exhaustedCount };
        },
      },
    ],
  },

  // #148 The Eaves of Mirkwood — While Active Location, encounter card effects cannot be canceled
  148: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        appliesTo: ({ self }, candidate) =>
          self.zone.scope === 'shared' &&
          self.zone.zone === 'ActiveLocation' &&
          candidate.controller !== null,
        apply: () => ({ addRestrictions: ['CANNOT_CANCEL_ENCOUNTER_EFFECTS'] }),
      },
    ],
  },

  // #149 Tangled Grove — X Threat equals the number of locations in the staging area
  149: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const locCount = ctx.state.sharedZones.StagingArea.filter(
            (eid) => ctx.state.entities[eid] && ctx.l2(eid).effectiveType === 'Location'
          ).length;
          return { setThreat: locCount };
        },
      },
    ],
  },

  // #157 Goblin Troop — Cannot have attachments. Other engaged Goblin enemies with same player get +1 ATK & +1 DEF
  157: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_ATTACHMENTS'] }),
      },
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (candidate.entityId === ctx.self.entityId) return false;
          if (ctx.self.zone.scope !== 'seat' || ctx.self.zone.zone !== 'EngagementArea') return false;
          if (
            candidate.zone.scope !== 'seat' ||
            candidate.zone.zone !== 'EngagementArea' ||
            candidate.zone.seat !== ctx.self.zone.seat
          ) {
            return false;
          }
          const snap = ctx.l2(candidate);
          return (
            snap.title !== 'Goblin Troop' &&
            snap.effectiveType === 'Enemy' &&
            snap.traits.has('Goblin')
          );
        },
        apply: () => ({ attackDelta: 1, defenseDelta: 1 }),
      },
    ],
  },

  // #165 Goblin Chieftain — X is stage number. Cannot have attachments. Cannot take damage unless Stage 4 (#145) has >= 8 progress!
  165: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state }) => {
          const x = getActiveQuestStageNumber(state);
          return { setAttack: x, setDefense: x, setThreat: x };
        },
      },
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: ({ state }) => {
          const vulnerable =
            getActiveQuestNumericId(state) === 145 && getActiveQuestProgress(state) >= 8;
          return {
            addRestrictions: vulnerable
              ? ['CANNOT_HAVE_ATTACHMENTS']
              : ['CANNOT_HAVE_ATTACHMENTS', 'CANNOT_TAKE_DAMAGE'],
          };
        },
      },
    ],
  },

  // #166 Cracked Pillar — Defense equals its Threat
  166: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: () => ({ setDefense: 4 }),
      },
    ],
  },

  // #167 Cave Torch — Restricted Objective
  167: {
    keywords: ['Restricted'],
  },

  // #168 Great Cave-troll — Cannot have attachments
  168: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_ATTACHMENTS'] }),
      },
    ],
  },

  // #172 Branching Paths — While in StagingArea, each Dark location gets +1 Threat
  172: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (
            ctx.self.zone.scope !== 'shared' ||
            ctx.self.zone.zone !== 'StagingArea' ||
            !isEntityInPlay(candidate)
          ) {
            return false;
          }
          const snap = ctx.l2(candidate);
          return snap.effectiveType === 'Location' && snap.traits.has('Dark');
        },
        apply: () => ({ threatDelta: 1 }),
      },
    ],
  },

  // #182–#185 Adaptation Campaign Boons — Permanent; grant Lore / Tactics / Spirit / Leadership resource icon!
  182: {
    keywords: ['Permanent'],
    layers: [{ layer: 'TYPE_SPHERE_CONTROL', whileAttached: true, apply: () => ({ addSpheres: ['Lore'] }) }],
  },
  183: {
    keywords: ['Permanent'],
    layers: [{ layer: 'TYPE_SPHERE_CONTROL', whileAttached: true, apply: () => ({ addSpheres: ['Tactics'] }) }],
  },
  184: {
    keywords: ['Permanent'],
    layers: [{ layer: 'TYPE_SPHERE_CONTROL', whileAttached: true, apply: () => ({ addSpheres: ['Spirit'] }) }],
  },
  185: {
    keywords: ['Permanent'],
    layers: [{ layer: 'TYPE_SPHERE_CONTROL', whileAttached: true, apply: () => ({ addSpheres: ['Leadership'] }) }],
  },
};
