// @lotr/cards — Declarative TypeScript Card Rules for MEC109 (The Fellowship of the Ring Saga Expansion, #578–#752)
// Uses shared `@lotr/cards/dsl/abilities` & `@lotr/cards/helpers` builders to keep card definitions concise and headless.

import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import {
  attachedStatBoost,
  selfRestrictions,
} from './dsl/abilities';
import {
  countControlledHobbitHeroesViaL2,
  isCharacterType,
  isEnemyHigherEngagementThanThreat,
} from './helpers';

function permanentTitleBoon(
  trait: string,
  statMod: {
    readonly willpowerDelta?: number;
    readonly attackDelta?: number;
    readonly defenseDelta?: number;
    readonly hitPointsDelta?: number;
  }
) {
  return {
    keywords: ['Permanent'] as const,
    canAttachTo: (_state: unknown, _self: unknown, target: { readonly effectiveType: string }) =>
      target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL' as const,
        whileAttached: true,
        apply: () => ({ addTraits: [trait] }),
      },
      {
        layer: 'STAT_AND_KEYWORD' as const,
        whileAttached: true,
        apply: () => statMod,
      },
    ],
  };
}

export const MEC109_CARD_PATCHES: CardPatchMap = {
  // #581 Merry (Tactics Hero): +1 ATK for each Hobbit hero you control
  581: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => ({
          attackDelta: countControlledHobbitHeroesViaL2(ctx, ctx.self.controller),
        }),
      },
    ],
  },

  // #585 Bill the Pony (Leadership Ally): Cannot have attachments. Each Hobbit character gets +1 HP.
  585: {
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: ['CANNOT_HAVE_ATTACHMENTS'] }),
      },
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (!isEntityInPlay(ctx.self) || !isEntityInPlay(candidate)) return false;
          const snap = ctx.l2(candidate);
          return isCharacterType(snap.effectiveType) && snap.traits.has('Hobbit');
        },
        apply: () => ({ hitPointsDelta: 1 }),
      },
    ],
  },

  // #587 Hobbit Cloak: Attached Hobbit hero gets +2 DEF vs enemy with higher engagement cost than your threat
  587: {
    canAttachTo: (_state, _self, target) =>
      target.effectiveType === 'Hero' && target.traits.includes('Hobbit'),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) =>
          isEnemyHigherEngagementThanThreat(
            ctx,
            ctx.state.attackingEnemyId,
            (ctx.attachedHost ?? candidate).controller
          )
            ? { defenseDelta: 2 }
            : {},
      },
    ],
  },

  // #588 Boromir (Tactics Ally): +2 DEF while defending vs enemy with higher engagement cost than your threat
  588: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) =>
          isEnemyHigherEngagementThanThreat(ctx, ctx.state.attackingEnemyId, ctx.self.controller)
            ? { defenseDelta: 2 }
            : {},
      },
    ],
  },

  // #590 Dagger of Westernesse: Restricted. Attached hero gets +1 ATK (+2 ATK vs higher engagement cost enemy)
  590: {
    keywords: ['Restricted'],
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => ({
          attackDelta: isEnemyHigherEngagementThanThreat(
            ctx,
            ctx.state.combatTargetEnemyId,
            (ctx.attachedHost ?? candidate).controller
          )
            ? 2
            : 1,
        }),
      },
    ],
  },

  // #597 Elf-stone: Attach to active location; attached location gets +1 quest point
  597: attachedStatBoost({ questPointsDelta: 1 }),

  // #602 Fellowship of the Ring: Attach to Ring-bearer; each hero gets +1 Willpower
  602: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.zone.scope !== 'attached' || !isEntityInPlay(candidate)) return false;
          return ctx.l2(candidate).effectiveType === 'Hero';
        },
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #640–#643 Permanent Title Boons (A Knife in the Dark)
  640: permanentTitleBoon('Ranger', { defenseDelta: 1 }),
  641: permanentTitleBoon('Healer', { hitPointsDelta: 2 }),
  642: permanentTitleBoon('Warrior', { attackDelta: 1 }),
  643: permanentTitleBoon('Noble', { willpowerDelta: 1 }),

  // #668 Watcher in the Water: Indestructible, Immune to player card effects, cannot leave staging, engaged with each player
  668: {
    keywords: ['Indestructible'],
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        apply: ({ state }) => ({
          virtualEngagedWithSeats: state.seatOrder.filter((sid) => !state.seats[sid]?.eliminated),
        }),
      },
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({
          addRestrictions: ['CANNOT_LEAVE_STAGING_AREA', 'IMMUNE_TO_PLAYER_CARD_EFFECTS'],
        }),
      },
    ],
  },

  // #683–#686 Council of Elrond Artifact Boons (Sting, Mithril Shirt, Glamdring, Andúril)
  683: attachedStatBoost(
    { willpowerDelta: 1, attackDelta: 1, defenseDelta: 1 },
    { keywords: ['Restricted'], heroesOnly: true }
  ),
  684: attachedStatBoost({ defenseDelta: 1, hitPointsDelta: 1 }, { heroesOnly: true }),
  685: attachedStatBoost({ attackDelta: 2 }, { keywords: ['Restricted'], heroesOnly: true }),
  686: attachedStatBoost(
    { willpowerDelta: 1, attackDelta: 1, defenseDelta: 1 },
    { keywords: ['Restricted'], heroesOnly: true }
  ),

  // #693 The Balrog: Indestructible, Immune to player card effects, cannot leave staging, virtually engaged with first player
  693: {
    keywords: ['Indestructible'],
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        apply: ({ state, self }) =>
          self.zone.scope === 'shared' && self.zone.zone === 'StagingArea'
            ? { virtualEngagedWithSeats: [state.firstPlayer] }
            : {},
      },
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({
          addRestrictions: ['CANNOT_LEAVE_STAGING_AREA', 'IMMUNE_TO_PLAYER_CARD_EFFECTS'],
        }),
      },
    ],
  },

  // #744 The Witch-king: Immune to player card effects
  744: selfRestrictions(['IMMUNE_TO_PLAYER_CARD_EFFECTS']),
};
