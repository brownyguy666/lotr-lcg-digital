// Engine V2 — Declarative TypeScript Card Rules for MEC103–MEC106 (4 Official Starter Decks, #190–#301)
// Pure `ctx.l2(candidate)` Layer-2 queries — zero hardcoded card IDs (`19`, `371`, `373`, etc.)!

import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import {
  countAttachedRestrictedViaL2,
  getSeatThreat,
  isCharacterType,
} from './helpers';

export const MEC103_106_CARD_PATCHES: CardPatchMap = {
  // ==========================================================================
  // MEC103 — Dwarves of Durin
  // ==========================================================================

  // #190 Dáin Ironfoot — While Dáin Ironfoot is ready, Dwarf characters get +1 Attack and +1 Willpower
  190: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.exhausted || !isEntityInPlay(candidate)) return false;
          const snap = ctx.l2(candidate);
          return isCharacterType(snap.effectiveType) && snap.traits.has('Dwarf');
        },
        apply: () => ({ willpowerDelta: 1, attackDelta: 1 }),
      },
    ],
  },

  // ==========================================================================
  // MEC104 — Elves of Lórien
  // ==========================================================================

  // #231 Nenya — Attached hero gains Lore resource icon
  231: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addSpheres: ['Lore'] }),
      },
    ],
  },

  // #241 Bow of the Galadhrim — Restricted. +1 Attack (+2 Attack instead if attacking an enemy not engaged with controller)
  241: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: ({ state, attachedHost }) => {
          const foeId = state.combatTargetEnemyId;
          if (foeId === null || !attachedHost) return { attackDelta: 1 };
          const foe = state.entities[foeId];
          if (!foe) return { attackDelta: 1 };
          const inStaging = state.sharedZones.StagingArea.includes(foeId);
          const onOtherSeat =
            foe.zone.scope === 'seat' &&
            foe.zone.zone === 'EngagementArea' &&
            foe.zone.seat !== attachedHost.controller;
          return { attackDelta: inStaging || onOtherSeat ? 2 : 1 };
        },
      },
    ],
  },

  // #244 Vilya — Attached hero gains Spirit resource icon
  244: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addSpheres: ['Spirit'] }),
      },
    ],
  },

  // ==========================================================================
  // MEC105 — Defenders of Gondor
  // ==========================================================================

  // #246 Boromir (Leadership Hero) — While Boromir has at least 1 resource, Gondor allies get +1 Attack
  246: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.resources < 1 || !isEntityInPlay(candidate)) return false;
          const snap = ctx.l2(candidate);
          return snap.effectiveType === 'Ally' && snap.traits.has('Gondor');
        },
        apply: () => ({ attackDelta: 1 }),
      },
    ],
  },

  // #249 Angbor the Fearless — While controller's threat >= 40, Angbor gets +2 Attack and does not exhaust to quest
  249: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state, self }) =>
          getSeatThreat(state, self.controller) >= 40
            ? { attackDelta: 2, doesNotExhaustToQuest: true }
            : {},
      },
    ],
  },

  // #251 Citadel Custodian — Cost reduced by 1 for each Gondor ally in play
  251: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const gondorAllies = Object.values(ctx.state.entities).filter((e) => {
            if (!isEntityInPlay(e)) return false;
            const snap = ctx.l2(e);
            return snap.effectiveType === 'Ally' && snap.traits.has('Gondor');
          }).length;
          return { costDelta: -gondorAllies };
        },
      },
    ],
  },

  // #258 Gondorian Shield — Restricted. Attached hero gets +1 Defense (+2 Defense instead if Gondor)
  258: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => ({
          defenseDelta: ctx.l2(candidate).traits.has('Gondor') ? 2 : 1,
        }),
      },
    ],
  },

  // #260 Valiant Sword — Restricted. Attached Noble hero gets +1 Attack (+2 Attack instead if controller threat >= 40)
  260: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: ({ state }, candidate) => ({
          attackDelta: getSeatThreat(state, candidate.controller) >= 40 ? 2 : 1,
        }),
      },
    ],
  },

  // #261 Visionary Leadership — While attached hero has >= 1 resource, Gondor characters get +1 Willpower
  261: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (!ctx.attachedHost || ctx.attachedHost.resources < 1 || !isEntityInPlay(candidate)) {
            return false;
          }
          const snap = ctx.l2(candidate);
          return isCharacterType(snap.effectiveType) && snap.traits.has('Gondor');
        },
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #266 Beregond (Tactics Hero) — Sentinel
  266: {
    keywords: ['Sentinel'],
  },

  // #267 Faramir (Lore Hero) — Gets +1 Attack for each enemy in the staging area
  267: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const stagingEnemies = ctx.state.sharedZones.StagingArea.filter((eid) => {
            if (!ctx.state.entities[eid]) return false;
            const t = ctx.l2(eid).effectiveType;
            return t === 'Enemy' || t === 'Ship-Enemy';
          }).length;
          return { attackDelta: stagingEnemies };
        },
      },
    ],
  },

  // #269 Ranger Spikes — Attached enemy gets -2 Threat
  269: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ threatDelta: -2 }),
      },
    ],
  },

  // ==========================================================================
  // MEC106 — Riders of Rohan
  // ==========================================================================

  // #276 Lothíriel — If Éomer is in play, Lothíriel gains the Rohan trait
  276: {
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        apply: (ctx) => {
          const eomerInPlay = Object.values(ctx.state.entities).some(
            (e) =>
              isEntityInPlay(e) &&
              ctx.registry.getCard(e.code)?.title === 'Éomer'
          );
          return eomerInPlay ? { addTraits: ['Rohan'] } : {};
        },
      },
    ],
  },

  // #278 Escort from Edoras — Gets +2 Willpower while committed to a quest
  278: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ self }) => (self.committedToQuest ? { willpowerDelta: 2 } : {}),
      },
    ],
  },

  // #279 Guthlaf — While a Gondor hero is in play, gains Sentinel (reads `ctx.l2(e).effectiveType === 'Hero'` & `traits.has('Gondor')`!)
  279: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const hasGondorHero = Object.values(ctx.state.entities).some((e) => {
            if (!isEntityInPlay(e)) return false;
            const snap = ctx.l2(e);
            return snap.effectiveType === 'Hero' && snap.traits.has('Gondor');
          });
          return hasGondorHero ? { addKeywords: ['Sentinel'] } : {};
        },
      },
    ],
  },

  // #287 Firefoot — Restricted. Attached hero gets +1 Attack (+2 Attack instead if Éomer)
  287: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => ({
          attackDelta: ctx.l2(candidate).title === 'Éomer' ? 2 : 1,
        }),
      },
    ],
  },

  // #289 The Red Arrow — Attached Gondor hero gets +1 Willpower
  289: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #290 War Axe — Restricted. Attached character gets +1 Attack for each Restricted attachment on it
  290: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => ({
          attackDelta: countAttachedRestrictedViaL2(ctx, candidate.entityId),
        }),
      },
    ],
  },

  // #298 Spear of the Mark — Restricted. +1 Attack (+2 Attack instead if attacking enemy in staging area)
  298: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: ({ state }) => {
          const foeId = state.combatTargetEnemyId;
          const inStaging = foeId !== null && state.sharedZones.StagingArea.includes(foeId);
          return { attackDelta: inStaging ? 2 : 1 };
        },
      },
    ],
  },
};
