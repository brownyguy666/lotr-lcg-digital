// @lotr/engine/pipeline — Tier 2 Replacement & Forced/Response Trigger Discovery (100% Headless)
import { getActiveSeatsClockwise, isEntityTextBlanked, isSeatRestricted } from '../layers';
import { CardRegistryView, isEntityInPlay } from '../state';
import { AtomicIntent, CardEntity, CardTriggerRule, GameState, PendingTriggerRef, ScriptStep, TriggerTiming } from '../types';
import { totalAvailableResourcesForSphere } from './resources';

export function findMatchingTriggers(
  state: GameState,
  registry: CardRegistryView,
  kind: 'Forced' | 'Response',
  timing: TriggerTiming,
  event: AtomicIntent
): PendingTriggerRef[] {
  const orderedSeats =
    state.perilSeat !== null && kind === 'Response'
      ? [state.perilSeat]
      : getActiveSeatsClockwise(state, state.firstPlayer);

  const results: PendingTriggerRef[] = [];

  const canEntityTriggerInZone = (ent: CardEntity, rule: CardTriggerRule): boolean => {
    const allowed = rule.activeZones;
    if (!allowed || allowed.length === 0) {
      return isEntityInPlay(ent);
    }
    if (ent.zone.scope === 'attached') return allowed.includes('Attached') || isEntityInPlay(ent);
    if (ent.zone.scope === 'shared') return allowed.includes(ent.zone.zone);
    if (ent.zone.scope === 'seat') return allowed.includes(ent.zone.zone);
    return false;
  };

  const allEntities = Object.values(state.entities);

  if (kind === 'Forced') {
    for (const ent of allEntities) {
      const def = registry.getCard(ent.code);
      if (!def?.triggers) continue;
      if (isEntityInPlay(ent) && isEntityTextBlanked(state, registry, ent.entityId)) continue;
      for (const rule of def.triggers) {
        if (rule.kind !== 'Forced' || rule.timing !== timing) continue;
        if (!canEntityTriggerInZone(ent, rule)) continue;
        const seat = ent.controller ?? state.firstPlayer;
        if (rule.condition({ state, registry, self: ent, seat, event })) {
          results.push({
            sourceEntityId: ent.entityId,
            sourceCode: ent.code,
            triggerId: rule.id,
            label: `${def.title} (Forced)`,
            seat,
          });
        }
      }
    }
    return results;
  }

  for (const seat of orderedSeats) {
    if (
      timing === 'WHEN_REVEALED_EFFECT_WOULD_RESOLVE' &&
      (event.uncancelable ||
        isSeatRestricted(state, registry, seat, 'CANNOT_CANCEL_ENCOUNTER_EFFECTS'))
    ) {
      continue;
    }
    for (const ent of allEntities) {
      const entSeat = ent.controller ?? ent.owner;
      if (entSeat !== seat) continue;
      const def = registry.getCard(ent.code);
      if (!def?.triggers) continue;
      if (isEntityInPlay(ent) && isEntityTextBlanked(state, registry, ent.entityId)) continue;

      for (const rule of def.triggers) {
        if (rule.kind !== 'Response' || rule.timing !== timing) continue;
        if (!canEntityTriggerInZone(ent, rule)) continue;

        const cost = rule.resourceCost ?? def.resourceCost ?? 0;
        const needsPay =
          rule.resourceCost !== undefined ||
          (ent.zone.scope === 'seat' && ent.zone.zone === 'Hand');
        if (needsPay && cost > 0) {
          if (totalAvailableResourcesForSphere(state, registry, seat, def.sphere) < cost) {
            continue;
          }
        }

        if (rule.condition({ state, registry, self: ent, seat, event })) {
          results.push({
            sourceEntityId: ent.entityId,
            sourceCode: ent.code,
            triggerId: rule.id,
            label: `${def.title} (Response)`,
            seat,
            costResourceAmount: needsPay ? cost : 0,
            discardSelfFromHand:
              rule.discardSelfFromHand ??
              (ent.zone.scope === 'seat' && ent.zone.zone === 'Hand' && def.type === 'Event'),
          });
        }
      }
    }
  }

  return results;
}

export function checkTier2Replacement(
  state: GameState,
  registry: CardRegistryView,
  intent: AtomicIntent
): readonly ScriptStep[] | null {
  for (const ent of Object.values(state.entities)) {
    if (!isEntityInPlay(ent)) continue;
    const def = registry.getCard(ent.code);
    if (!def?.replacements) continue;
    if (isEntityTextBlanked(state, registry, ent.entityId)) continue;

    for (const rep of def.replacements) {
      if (rep.matches({ state, registry, self: ent, intent })) {
        return rep.replace({ state, registry, self: ent, intent });
      }
    }
  }
  return null;
}
