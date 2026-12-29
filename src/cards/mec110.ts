// @lotr/cards — Declarative TypeScript Card Rules for MEC110 (Dream-chaser Hero Expansion, #753–#827)
// Pure headless rules built on `@lotr/cards/dsl/abilities` and `@lotr/cards/helpers`.

import { getAttachmentsOf, isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';
import {
  attachedAddSphere,
  attachedStatBoost,
  selfRestrictions,
  whileTopDiscardTypeBoost,
} from './dsl/abilities';
import {
  countControlledByPredicateViaL2,
  countDiscardCopiesByNumericId,
  entityHasAttachedTraitViaL2,
  getTopDiscardEntity,
  isCharacterType,
} from './helpers';

export const MEC110_CARD_PATCHES: CardPatchMap = {
  // #754 Elfhelm (Leadership Hero): Each hero with an attached Mount gets +1 WP (Spirit), +1 ATK (Tactics), +1 DEF (Leadership)
  754: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (!isEntityInPlay(ctx.self) || !isEntityInPlay(candidate)) return false;
          if (ctx.l2(candidate).effectiveType !== 'Hero') return false;
          return entityHasAttachedTraitViaL2(ctx, candidate.entityId, 'Mount');
        },
        apply: (ctx, candidate) => {
          const spheres = ctx.l2(candidate).spheres;
          return {
            ...(spheres.has('Spirit') ? { willpowerDelta: 1 } : {}),
            ...(spheres.has('Tactics') ? { attackDelta: 1 } : {}),
            ...(spheres.has('Leadership') ? { defenseDelta: 1 } : {}),
          };
        },
      },
    ],
  },

  // #758 Lanwyn (Spirit Hero) & #759 Argalad (Lore Hero) — Ranged
  758: { keywords: ['Ranged'] },
  759: { keywords: ['Ranged'] },

  // #763 Eldahir (Leadership Ally) — Sentinel
  763: { keywords: ['Sentinel'] },

  // #765 Warden of the Havens — While top card of your discard pile is an Attachment, gets +2 DEF and Sentinel
  765: whileTopDiscardTypeBoost('Attachment', {
    defenseDelta: 2,
    addKeywords: ['Sentinel'],
  }),

  // #766 Armored Destrier — Restricted Mount
  766: { keywords: ['Restricted'] },

  // #768 In Service of the Steward — Attached character gains the Gondor trait
  768: {
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addTraits: ['Gondor'] }),
      },
    ],
  },

  // #777 Déorwine — Sentinel; #778 Marksman of Lórien — Ranged
  777: { keywords: ['Sentinel'] },
  778: { keywords: ['Ranged'] },

  // #780 Mithlond Sea-watcher — While top card of your discard pile is an Ally, gets +2 ATK and Ranged
  780: whileTopDiscardTypeBoost('Ally', {
    attackDelta: 2,
    addKeywords: ['Ranged'],
  }),

  // #782 Veteran Sword-elf — Gets +1 ATK and +1 DEF for each copy of Veteran Sword-elf in your discard pile
  782: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const copies = countDiscardCopiesByNumericId(ctx.state, ctx.self.controller, 782);
          return copies > 0 ? { attackDelta: copies, defenseDelta: copies } : {};
        },
      },
    ],
  },

  // #784 Raiment of War — Counts as 2 Restricted attachments; +1 ATK, +1 DEF, +2 HP
  784: attachedStatBoost(
    { attackDelta: 1, defenseDelta: 1, hitPointsDelta: 2 },
    { keywords: ['Restricted'] }
  ),

  // #785 Vigilant Guard — Attached Warrior character gets +2 HP
  785: attachedStatBoost({ hitPointsDelta: 2 }),

  // #794 Sailor of Lune — While top card of your discard pile is an Event, +1 WP and cannot be damaged while questing
  794: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const top = getTopDiscardEntity(ctx.state, ctx.self.controller);
          if (!top || ctx.registry.getCard(top.code)?.type !== 'Event') return {};
          return { willpowerDelta: 1 };
        },
      },
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: (ctx) => {
          if (!ctx.self.committedToQuest) return {};
          const top = getTopDiscardEntity(ctx.state, ctx.self.controller);
          if (!top || ctx.registry.getCard(top.code)?.type !== 'Event') return {};
          return { addRestrictions: ['CANNOT_TAKE_DAMAGE'] };
        },
      },
    ],
  },

  // #800 Windfola — Restricted Mount; attached hero gets +1 WP
  800: attachedStatBoost({ willpowerDelta: 1 }, { keywords: ['Restricted'], heroesOnly: true }),

  // #808 Ioreth — Cannot attack or defend
  808: selfRestrictions(['CANNOT_ATTACK', 'CANNOT_DEFEND']),

  // #809 Lindon Navigator — Does not exhaust to commit to a quest
  809: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: () => ({ doesNotExhaustToQuest: true }),
      },
    ],
  },

  // #812 Entangling Nets — Trap; attached enemy gets -2 ATK and -2 DEF
  812: attachedStatBoost({ attackDelta: -2, defenseDelta: -2 }),

  // #815 Ranger Spear — Restricted; attached Ranger gets +1 ATK (+2 ATK vs enemy with an attachment)
  815: {
    keywords: ['Restricted'],
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx) => {
          const enemyId = ctx.state.combatTargetEnemyId;
          const hasAtt = enemyId !== null && getAttachmentsOf(ctx.state, enemyId).length > 0;
          return { attackDelta: hasAtt ? 2 : 1 };
        },
      },
    ],
  },

  // #823 Narya — Attached character (Círdan or Gandalf) gains a Leadership resource icon
  823: attachedAddSphere('Leadership'),

  // #824 Prince of Dol Amroth — Attached Prince Imrahil gains the Outlands trait
  824: {
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({ addTraits: ['Outlands'] }),
      },
    ],
  },

  // #825 Strider — While <= 2 heroes: does not exhaust to quest; while <= 5 characters: +2 WP
  825: {
    canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx, candidate) => {
          const seat = (ctx.attachedHost ?? candidate).controller;
          const heroCnt = countControlledByPredicateViaL2(
            ctx,
            seat,
            (snap) => snap.effectiveType === 'Hero'
          );
          const charCnt = countControlledByPredicateViaL2(ctx, seat, (snap) =>
            isCharacterType(snap.effectiveType)
          );
          return {
            ...(heroCnt <= 2 ? { doesNotExhaustToQuest: true } : {}),
            ...(charCnt <= 5 ? { willpowerDelta: 2 } : {}),
          };
        },
      },
    ],
  },

  // #826 Justice Shall Be Done — Victory 1
  826: { keywords: ['Victory'] },
};
