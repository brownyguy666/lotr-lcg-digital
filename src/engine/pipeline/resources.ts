// @lotr/engine/pipeline — Sphere Resource Pool & Payment Helpers (100% Headless)
import { getEffectiveCard } from '../layers';
import { CardRegistryView } from '../state';
import { GameState, SeatId, Sphere } from '../types';

export function totalAvailableResourcesForSphere(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  sphere: Sphere | undefined
): number {
  const seatObj = state.seats[seat];
  if (!seatObj || seatObj.eliminated) return 0;
  let sum = 0;
  for (const eid of seatObj.zones.PlayArea) {
    const ent = state.entities[eid];
    if (!ent) continue;
    const eff = getEffectiveCard(state, registry, eid);
    if (eff.effectiveType !== 'Hero') continue;
    if (!sphere || sphere === 'Neutral' || eff.spheres.includes(sphere)) {
      sum += ent.resources;
    }
  }
  return sum;
}

export function spendSeatSphereResources(
  state: GameState,
  registry: CardRegistryView,
  seat: SeatId,
  sphere: Sphere | undefined,
  amount: number
): boolean {
  if (amount <= 0) return true;
  if (totalAvailableResourcesForSphere(state, registry, seat, sphere) < amount) return false;
  const seatObj = state.seats[seat];
  if (!seatObj) return false;

  let remaining = amount;
  for (const eid of seatObj.zones.PlayArea) {
    if (remaining <= 0) break;
    const ent = state.entities[eid];
    if (!ent || ent.resources <= 0) continue;
    const eff = getEffectiveCard(state, registry, eid);
    if (eff.effectiveType !== 'Hero') continue;
    if (!sphere || sphere === 'Neutral' || eff.spheres.includes(sphere)) {
      const take = Math.min(remaining, ent.resources);
      ent.resources -= take;
      remaining -= take;
    }
  }
  return remaining === 0;
}

// ============================================================================
