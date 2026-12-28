// Engine V2 — Declarative TypeScript Card Rules for MEC108 (Angmar Awakened Campaign Expansion, #377–#577)

import { isEntityInPlay } from '../engine/state';
import { CardPatchMap } from './catalog';

export const MEC108_CARD_PATCHES: CardPatchMap = {
  // #398 Iârion (Objective-Ally): WP/ATK/DEF = X (number of quest cards in play)
  398: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const sideQuestsInPlay = Object.values(ctx.state.entities).filter((e) => {
            if (e.zone.scope !== 'shared' || e.zone.zone !== 'StagingArea') return false;
            const def = ctx.registry.getCard(e.code);
            return (
              def?.type === 'Encounter Side Quest' || def?.type === 'Player Side Quest'
            );
          }).length;
          const totalQuests = 1 + sideQuestsInPlay;
          return {
            willpowerDelta: totalQuests,
            attackDelta: totalQuests,
            defenseDelta: totalQuests,
          };
        },
      },
    ],
  },

  // #438 Orc Ambush (Encounter Side Quest): While in staging area, each Orc enemy gets +1 Threat, +1 ATK, +1 DEF
  438: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.zone.scope !== 'shared' || ctx.self.zone.zone !== 'StagingArea') {
            return false;
          }
          if (!isEntityInPlay(candidate)) return false;
          const snap = ctx.l2(candidate);
          return snap.effectiveType === 'Enemy' && snap.traits.has('Orc');
        },
        apply: () => ({ threatDelta: 1, attackDelta: 1, defenseDelta: 1 }),
      },
    ],
  },

  // #540 Iârion's Pendant (Boon Attachment): +1 WP
  540: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #546 Hardy (Permanent Boon): +2 HP
  546: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ hitPointsDelta: 2 }),
      },
    ],
  },

  // #547 Resolute (Permanent Boon): +1 WP
  547: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #548 Ruthless (Permanent Boon): +1 ATK
  548: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ attackDelta: 1 }),
      },
    ],
  },

  // #549 Stalwart (Permanent Boon): +1 DEF
  549: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ defenseDelta: 1 }),
      },
    ],
  },

  // #551 Amarthiúl's Courage (Boon): +1 WP, +1 HP
  551: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1, hitPointsDelta: 1 }),
      },
    ],
  },

  // #564 Mail of Eärnur (Boon): +2 HP
  564: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ hitPointsDelta: 2 }),
      },
    ],
  },

  // #569 Daechanar's Brand (Boon): +1 ATK (+2 vs Undead)
  569: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx) => {
          const tgtId = ctx.state.combatTargetEnemyId;
          const tgt = tgtId !== null ? ctx.state.entities[tgtId] : undefined;
          const vsUndead = Boolean(tgt && ctx.l2(tgt).traits.has('Undead'));
          return { attackDelta: vsUndead ? 2 : 1 };
        },
      },
    ],
  },

  // #570 Heirloom of Iârchon (Boon): +1 WP
  570: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ willpowerDelta: 1 }),
      },
    ],
  },

  // #571 Orders from Angmar (Boon): +1 DEF (+2 vs Undead)
  571: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx) => {
          const atkId = ctx.state.attackingEnemyId;
          const atkEnt = atkId !== null ? ctx.state.entities[atkId] : undefined;
          const vsUndead = Boolean(atkEnt && ctx.l2(atkEnt).traits.has('Undead'));
          return { defenseDelta: vsUndead ? 2 : 1 };
        },
      },
    ],
  },

  // #575 Raiment of the Second Age (Boon): +2 ATK, +2 HP
  575: {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => ({ attackDelta: 2, hitPointsDelta: 2 }),
      },
    ],
  },
};
