// Engine V2 — Declarative TypeScript Card Rules for MEC107 (Angmar Awakened Hero Expansion, #302–#376)
// Pure `ctx.l2(...)` & `ctx.countEngagedEnemies(...)` (automatically honors both physical AND virtual engagement!).

import { Effects } from '../engine/dsl';
import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import {
  getSeatThreat,
  sharesTraitWithVictoryDisplayViaL2,
} from './helpers';

export const MEC107_CARD_PATCHES: CardPatchMap = {
  // #302 Amarthiúl — While engaged with >= 1 enemy (physical OR virtual!), gains Tactics resource icon
  302: {
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        apply: (ctx) =>
          ctx.countEngagedEnemies(ctx.self.controller) >= 1
            ? { addSpheres: ['Tactics'] }
            : {},
      },
    ],
  },

  // #303 Halbarad — While engaged with any enemy, does not exhaust to commit to a quest; may optionally engage +1 enemy
  303: {
    maxOptionalEngagements: 2,
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) =>
          ctx.countEngagedEnemies(ctx.self.controller) >= 1
            ? { doesNotExhaustToQuest: true }
            : {},
      },
    ],
  },

  // #304 Aragorn (Tactics Hero) — Each enemy engaged with controller (physical OR virtual!) gets -1 Defense
  304: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.controller === null) return false;
          const snap = ctx.l2(candidate);
          if (snap.effectiveType !== 'Enemy' && snap.effectiveType !== 'Ship-Enemy') return false;
          const physical =
            candidate.zone.scope === 'seat' &&
            candidate.zone.zone === 'EngagementArea' &&
            candidate.zone.seat === ctx.self.controller;
          return physical || snap.virtualEngagedSeats.has(ctx.self.controller);
        },
        apply: () => ({ defenseDelta: -1 }),
      },
    ],
  },

  // #305 Dori (Tactics Hero) — Sentinel
  305: {
    keywords: ['Sentinel'],
  },

  // #309 Rossiel (Lore Hero) — +2 Willpower if active location shares trait with Victory Display location; +2 Defense if attacking enemy shares trait with Victory Display enemy
  309: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          let willpowerDelta = 0;
          let defenseDelta = 0;
          const activeLocId = ctx.state.sharedZones.ActiveLocation[0];
          if (activeLocId !== undefined) {
            const locEnt = ctx.state.entities[activeLocId];
            if (locEnt && sharesTraitWithVictoryDisplayViaL2(ctx, locEnt, 'Location')) {
              willpowerDelta = 2;
            }
          }
          if (ctx.state.attackingEnemyId !== null) {
            const atkEnt = ctx.state.entities[ctx.state.attackingEnemyId];
            if (atkEnt && sharesTraitWithVictoryDisplayViaL2(ctx, atkEnt, 'Enemy')) {
              defenseDelta = 2;
            }
          }
          return { willpowerDelta, defenseDelta };
        },
      },
    ],
  },

  // #311 Guardian of Arnor — Sentinel. Gets +1 Defense for each enemy engaged with controller
  311: {
    keywords: ['Sentinel'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => ({
          defenseDelta: ctx.countEngagedEnemies(ctx.self.controller),
        }),
      },
    ],
  },

  // #312 Ingold — Gets +1 Willpower for each Hero (`ctx.l2(e).effectiveType === 'Hero'`) with >= 1 resource controlled by same seat
  312: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const heroesWithRes = Object.values(ctx.state.entities).filter(
            (e) =>
              isEntityInPlay(e) &&
              e.controller === ctx.self.controller &&
              e.resources > 0 &&
              ctx.l2(e).effectiveType === 'Hero'
          ).length;
          return { willpowerDelta: heroesWithRes };
        },
      },
    ],
  },

  // #313 Veteran of Osgiliath — Gets +1 Willpower, +1 Attack, and +1 Defense while threat >= 40
  313: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state, self }) =>
          getSeatThreat(state, self.controller) >= 40
            ? { willpowerDelta: 1, attackDelta: 1, defenseDelta: 1 }
            : {},
      },
    ],
  },

  // #317 Sword of Númenor — Restricted. Attached hero gets +1 Attack
  317: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ attackDelta: 1 }),
      },
    ],
  },

  // #323 Ranger of the North — Encounter. Surge. Ranged. Sentinel.
  323: {
    keywords: ['Encounter', 'Surge', 'Ranged', 'Sentinel'],
  },

  // #326 Beechbone — Cannot have restricted attachments
  326: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_RESTRICTED_ATTACHMENTS'] }),
      },
    ],
  },

  // #327 Derndingle Warrior — Sentinel. Cannot have restricted attachments
  327: {
    keywords: ['Sentinel'],
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_RESTRICTED_ATTACHMENTS'] }),
      },
    ],
  },

  // #329 Fornost Bowman — Ranged. Gets +1 Attack for each enemy engaged with controller
  329: {
    keywords: ['Ranged'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => ({
          attackDelta: ctx.countEngagedEnemies(ctx.self.controller),
        }),
      },
    ],
  },

  // #332 Elven Spear, #333 Raven-winged Helm — Restricted
  332: { keywords: ['Restricted'] },
  333: { keywords: ['Restricted'] },

  // #334 Secret Vigil — Attached enemy gets -1 Threat
  334: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ threatDelta: -1 }),
      },
    ],
  },

  // #340 Delay the Enemy — Player Side Quest with 'Battle' keyword (characters use Attack instead of Willpower!)
  340: {
    keywords: ['Battle', 'Victory'],
  },

  // #345 Warden of Annúminas — Gets +1 Willpower for each enemy engaged with controller
  345: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => ({
          willpowerDelta: ctx.countEngagedEnemies(ctx.self.controller),
        }),
      },
    ],
  },

  // #348 Star Brooch — While engaged with an enemy, attached hero gets +1 Willpower and its Willpower cannot be reduced
  348: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => {
          if (ctx.countEngagedEnemies(candidate.controller) < 1) return {};
          const printedWp = ctx.registry.getCard(candidate.code)?.willpower ?? 0;
          return {
            willpowerDelta: 1,
            minWillpowerFloor: printedWp + 1,
          };
        },
      },
    ],
  },

  // #355 East Road Ranger — Gets +2 Willpower while committed to a side quest
  355: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          if (!ctx.self.committedToQuest || ctx.state.activeQuestTargetId === null) return {};
          if (!ctx.state.entities[ctx.state.activeQuestTargetId]) return {};
          const qType = ctx.l2(ctx.state.activeQuestTargetId).effectiveType;
          const isSQ = qType === 'Player Side Quest' || qType === 'Encounter Side Quest';
          return isSQ ? { willpowerDelta: 2 } : {};
        },
      },
    ],
  },

  // #359 Wellinghall Preserver — Cannot have restricted attachments
  359: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_RESTRICTED_ATTACHMENTS'] }),
      },
    ],
  },

  // #371 Elf-friend — Attached character gains the Noldor and Silvan traits
  371: {
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addTraits: ['Noldor', 'Silvan'] }),
      },
    ],
  },

  // #372 Favor of the Valar — Attaches to Threat Dial; Tier 2 replacement ('instead') prevents threat elimination -> resets threat to 45!
  372: {
    attachesToThreatDial: true,
    replacements: [
      {
        id: 'favor-of-the-valar-save',
        matches: ({ self, intent }) =>
          self.zone.scope === 'seat' &&
          self.zone.zone === 'ThreatDial' &&
          intent.type === 'ELIMINATE_SEAT' &&
          intent.seat === self.zone.seat,
        replace: ({ state, self }) => {
          const seatId = self.zone.scope === 'seat' ? self.zone.seat : 0;
          const cur = state.seats[seatId]?.threat ?? 50;
          return [
            Effects.changeThreat(seatId, 45 - cur, 'player'),
            Effects.moveEntity(
              self.entityId,
              { scope: 'seat', seat: self.owner ?? seatId, zone: 'PlayerDiscard' },
              'player'
            ),
          ];
        },
      },
    ],
  },

  // #373 Sword-thain — Attach to a unique Ally. Attached character loses Ally card type and gains Hero card type!
  373: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Ally' && target.isUnique,
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({
          setCardType: 'Hero',
          gainsResourceInResourcePhase: true,
        }),
      },
    ],
  },
};
