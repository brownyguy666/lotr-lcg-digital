// @lotr/cards — Declarative TypeScript Card Rules for MEC108 (Angmar Awakened Campaign Expansion, #377–#577)
// Uses shared `@lotr/cards/dsl/abilities` builders to eliminate boilerplate.

import { CardPatchMap } from './catalog';
import {
  attachedStatBoost,
  attachedVsEnemyTraitBoost,
  stagingTraitAura,
} from './dsl/abilities';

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
            return def?.type === 'Encounter Side Quest' || def?.type === 'Player Side Quest';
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

  // #438 Orc Ambush (Encounter Side Quest): Each Orc enemy gets +1 Threat, +1 ATK, +1 DEF
  438: stagingTraitAura('Enemy', 'Orc', { threatDelta: 1, attackDelta: 1, defenseDelta: 1 }),

  // Campaign Boons & Permanent Upgrades (#540, #546–#551, #564, #569–#571, #575)
  540: attachedStatBoost({ willpowerDelta: 1 }),
  546: attachedStatBoost({ hitPointsDelta: 2 }),
  547: attachedStatBoost({ willpowerDelta: 1 }),
  548: attachedStatBoost({ attackDelta: 1 }),
  549: attachedStatBoost({ defenseDelta: 1 }),
  551: attachedStatBoost({ willpowerDelta: 1, hitPointsDelta: 1 }),
  564: attachedStatBoost({ hitPointsDelta: 2 }),
  569: attachedVsEnemyTraitBoost('Undead', 'attack', { attackDelta: 1 }, { attackDelta: 2 }),
  570: attachedStatBoost({ willpowerDelta: 1 }),
  571: attachedVsEnemyTraitBoost('Undead', 'defense', { defenseDelta: 1 }, { defenseDelta: 2 }),
  575: attachedStatBoost({ attackDelta: 2, hitPointsDelta: 2 }),
};
