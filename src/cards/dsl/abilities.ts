// @lotr/cards/dsl — Reusable Declarative Card Ability Builders
// Eliminates repeated layer/restriction/attachment boilerplate across expansion packs (`mec101` .. `mec115`).

import { isEntityInPlay } from '../../engine/state';
import {
  CardType,
  Keyword,
  RestrictionKind,
  Sphere,
  StatModification,
} from '../../engine/types';
import { CardPatchMap } from '../catalog';
import { getSeatThreat, getTopDiscardEntity } from '../helpers';

export type CardRulePatch = NonNullable<CardPatchMap[number]>;

/** Grants constant stat/keyword modifications to the host while this card is attached. */
export function attachedStatBoost(
  mod: StatModification,
  options?: {
    readonly keywords?: readonly Keyword[];
    readonly heroesOnly?: boolean;
  }
): CardRulePatch {
  return {
    ...(options?.keywords ? { keywords: options.keywords } : {}),
    ...(options?.heroesOnly
      ? { canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero' }
      : {}),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: () => mod,
      },
    ],
  };
}

/** Grants an additional resource Sphere icon (and optional traits) to the attached character at Layer 2. */
export function attachedAddSphere(
  sphere: Sphere,
  options?: {
    readonly keywords?: readonly Keyword[];
    readonly heroesOnly?: boolean;
    readonly addTraits?: readonly string[];
  }
): CardRulePatch {
  return {
    ...(options?.keywords ? { keywords: options.keywords } : {}),
    ...(options?.heroesOnly
      ? { canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero' }
      : {}),
    layers: [
      {
        layer: 'TYPE_SPHERE_CONTROL',
        whileAttached: true,
        apply: () => ({
          addSpheres: [sphere],
          ...(options?.addTraits ? { addTraits: options.addTraits } : {}),
        }),
      },
    ],
  };
}

/**
 * Grants `baseMod` to attached host, upgraded to `vsTraitMod` when attacking (`mode === 'attack'`)
 * or defending against (`mode === 'defense'`) an enemy with `enemyTrait` (e.g. `Undead`, `Orc`).
 */
export function attachedVsEnemyTraitBoost(
  enemyTrait: string,
  mode: 'attack' | 'defense',
  baseMod: StatModification,
  vsTraitMod: StatModification,
  keywords?: readonly Keyword[]
): CardRulePatch {
  return {
    ...(keywords ? { keywords } : {}),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        whileAttached: true,
        apply: (ctx) => {
          const enemyId =
            mode === 'attack' ? ctx.state.combatTargetEnemyId : ctx.state.attackingEnemyId;
          const enemy = enemyId !== null ? ctx.state.entities[enemyId] : undefined;
          return enemy && ctx.l2(enemy).traits.has(enemyTrait) ? vsTraitMod : baseMod;
        },
      },
    ],
  };
}

/** While this card is in the Staging Area, applies `mod` to every in-play card of `targetType` having `trait`. */
export function stagingTraitAura(
  targetType: CardType,
  trait: string,
  mod: StatModification
): CardRulePatch {
  return {
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        appliesTo: (ctx, candidate) => {
          if (ctx.self.zone.scope !== 'shared' || ctx.self.zone.zone !== 'StagingArea') {
            return false;
          }
          if (!isEntityInPlay(candidate)) return false;
          const snap = ctx.l2(candidate);
          return snap.effectiveType === targetType && snap.traits.has(trait);
        },
        apply: () => mod,
      },
    ],
  };
}

/** Applies permanent Layer-4 `Cannot`/`Immune` restrictions to self (with optional printed keywords). */
export function selfRestrictions(
  restrictions: readonly RestrictionKind[],
  keywords?: readonly Keyword[]
): CardRulePatch {
  return {
    ...(keywords ? { keywords } : {}),
    layers: [
      {
        layer: 'FLOOR_CAP_CANNOT',
        apply: () => ({ addRestrictions: restrictions }),
      },
    ],
  };
}

/** Applies `mod` to self while controller's threat is at or above `threshold` (default Valour 40). */
export function valourSelfBoost(
  mod: StatModification,
  threshold = 40,
  keywords?: readonly Keyword[]
): CardRulePatch {
  return {
    ...(keywords ? { keywords } : {}),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: ({ state, self }) =>
          getSeatThreat(state, self.controller) >= threshold ? mod : {},
      },
    ],
  };
}

/** Scales one stat on self by +1 per enemy engaged (physically or virtually) with controller. */
export function perEngagedEnemySelfBoost(
  stat: 'willpower' | 'attack' | 'defense',
  keywords?: readonly Keyword[]
): CardRulePatch {
  return {
    ...(keywords ? { keywords } : {}),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const n = ctx.countEngagedEnemies(ctx.self.controller);
          if (stat === 'willpower') return { willpowerDelta: n };
          if (stat === 'attack') return { attackDelta: n };
          return { defenseDelta: n };
        },
      },
    ],
  };
}

/** Applies `mod` to self while the top card of controller's `PlayerDiscard` has printed type `discardType`. */
export function whileTopDiscardTypeBoost(
  discardType: CardType,
  mod: StatModification,
  keywords?: readonly Keyword[]
): CardRulePatch {
  return {
    ...(keywords ? { keywords } : {}),
    layers: [
      {
        layer: 'STAT_AND_KEYWORD',
        apply: (ctx) => {
          const top = getTopDiscardEntity(ctx.state, ctx.self.controller);
          if (!top) return {};
          const topDef = ctx.registry.getCard(top.code);
          return topDef?.type === discardType ? mod : {};
        },
      },
    ],
  };
}
