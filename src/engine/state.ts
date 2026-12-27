// Engine V2 — Flat Serializable GameState, Seeded PRNG, Fast Cloning, State Redaction, & Epic Dual-Table Coordinator
// Zero global variables (`no let S`). Every operation takes an explicit `GameState` or `EpicCoordinatorState`.

import {
  CardCode,
  CardDefinition,
  CardEntity,
  CompassHeading,
  EntityId,
  GameState,
  PendingPrompt,
  PlayerDecision,
  SeatId,
  SeatState,
  SeatZone,
  SharedZone,
  TableId,
  ZoneId,
} from './types';

export const ALL_SHARED_ZONES: readonly SharedZone[] = [
  'QuestDeck',
  'ActiveQuest',
  'StagingArea',
  'ActiveLocation',
  'EncounterDeck',
  'EncounterDiscard',
  'CavesDeck',
  'CavesDiscard',
  'VictoryDisplay',
  'CampaignPool',
  'SetAside',
  'RemovedFromGame',
] as const;

export const ALL_SEAT_ZONES: readonly SeatZone[] = [
  'PlayArea',
  'EngagementArea',
  'Hand',
  'PlayerDeck',
  'PlayerDiscard',
  'DeadPile',
  'ThreatDial',
  'RingBearerZone',
] as const;

// ============================================================================
// 1. Deterministic Serializable PRNG (Mulberry32 stored inside GameState.rngState)
// ============================================================================

export function nextRandomFloat(state: GameState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function shuffleInPlace<T>(state: GameState, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandomFloat(state) * (i + 1));
    const tmp = items[i];
    const picked = items[j];
    if (tmp !== undefined && picked !== undefined) {
      items[i] = picked;
      items[j] = tmp;
    }
  }
  return items;
}

// ============================================================================
// 2. GameState Construction & Fast Serializable Cloning
// ============================================================================

export interface SeatSetupConfig {
  readonly seatId: SeatId;
  readonly heroCodes: readonly CardCode[];
  readonly deckCodes: readonly CardCode[];
  readonly ringBearerCode?: CardCode;
  readonly oneRingCode?: CardCode;
  readonly startingThreatOverride?: number;
}

export interface CreateGameConfig {
  readonly tableId?: TableId;
  readonly scenarioCode: string;
  readonly seed: number;
  readonly firstPlayer?: SeatId;
  readonly seats: readonly SeatSetupConfig[];
  readonly encounterDeckCodes?: readonly CardCode[];
  readonly questCodes?: readonly CardCode[];
  readonly cavesDeckCodes?: readonly CardCode[];
  readonly initialHeading?: CompassHeading | null;
}

export interface CardRegistryView {
  getCard(code: CardCode): CardDefinition | undefined;
}

export function createEmptyGameState(config: {
  tableId?: TableId;
  scenarioCode: string;
  seed: number;
  seatIds: readonly SeatId[];
  firstPlayer?: SeatId;
  initialHeading?: CompassHeading | null;
}): GameState {
  const sharedZones = {} as Record<SharedZone, EntityId[]>;
  for (const z of ALL_SHARED_ZONES) sharedZones[z] = [];

  const seats: Record<number, SeatState> = {};
  for (const sid of config.seatIds) {
    const zMap = {} as Record<SeatZone, EntityId[]>;
    for (const sz of ALL_SEAT_ZONES) zMap[sz] = [];
    seats[sid] = {
      seatId: sid,
      threat: 0,
      eliminated: false,
      zones: zMap,
    };
  }

  const fp = config.firstPlayer ?? config.seatIds[0] ?? 0;

  return {
    tableId: config.tableId ?? 'table-main',
    scenarioCode: config.scenarioCode,
    initialSeed: config.seed >>> 0,
    rngState: config.seed >>> 0,
    nextEntityId: 1,
    nextEffectId: 1,
    nextPromptId: 1,
    nextEventId: 1,
    round: 1,
    phase: 'Setup',
    firstPlayer: fp,
    seatOrder: [...config.seatIds],
    seats,
    sharedZones,
    entities: {},
    activeQuestTargetId: null,
    attackingEnemyId: null,
    combatTargetEnemyId: null,
    heading: config.initialHeading ?? null,
    perilSeat: null,
    actionWindowsForbidden: false,
    atRoundEndBarrier: false,
    lastingEffects: [],
    stepQueue: [],
    continuationStack: [],
    pendingPrompt: null,
    outcome: null,
    eventHistory: [],
    actionLog: [],
    logMessages: [],
  };
}

export function spawnEntity(
  state: GameState,
  code: CardCode,
  zone: ZoneId,
  owner: SeatId | null,
  def?: CardDefinition
): CardEntity {
  const entityId = state.nextEntityId++;
  const entity: CardEntity = {
    entityId,
    code,
    owner,
    controller: owner,
    zone,
    exhausted: false,
    committedToQuest: false,
    damage: 0,
    progress: 0,
    resources: 0,
    timeCounters: def?.timeX ?? def?.keywordValues?.['Time'] ?? 0,
    faceDown: zone.scope === 'shadow',
    isRingBearer: false,
    sailingSuccessIcon: Boolean(def?.sailingSuccess),
  };
  state.entities[entityId] = entity;
  addEntityToZoneList(state, entityId, zone);
  return entity;
}

export function removeEntityFromZoneList(state: GameState, entityId: EntityId, zone: ZoneId): void {
  if (zone.scope === 'shared') {
    const arr = state.sharedZones[zone.zone];
    const idx = arr.indexOf(entityId);
    if (idx >= 0) arr.splice(idx, 1);
  } else if (zone.scope === 'seat') {
    const seat = state.seats[zone.seat];
    if (!seat) return;
    const arr = seat.zones[zone.zone];
    const idx = arr.indexOf(entityId);
    if (idx >= 0) arr.splice(idx, 1);
  }
}

export function addEntityToZoneList(state: GameState, entityId: EntityId, zone: ZoneId): void {
  if (zone.scope === 'shared') {
    const arr = state.sharedZones[zone.zone];
    if (!arr.includes(entityId)) arr.push(entityId);
  } else if (zone.scope === 'seat') {
    const seat = state.seats[zone.seat];
    if (!seat) return;
    const arr = seat.zones[zone.zone];
    if (!arr.includes(entityId)) arr.push(entityId);
  }
}

export function moveEntityZoneRaw(state: GameState, entityId: EntityId, toZone: ZoneId): void {
  const ent = state.entities[entityId];
  if (!ent) return;
  removeEntityFromZoneList(state, entityId, ent.zone);
  ent.zone = toZone;
  ent.faceDown = toZone.scope === 'shadow';
  if (toZone.scope === 'seat') {
    ent.controller = toZone.seat;
  } else if (toZone.scope === 'attached') {
    const host = state.entities[toZone.hostId];
    if (host) ent.controller = host.controller;
  }
  addEntityToZoneList(state, entityId, toZone);
}

export function getAttachmentsOf(state: GameState, hostId: EntityId): CardEntity[] {
  const out: CardEntity[] = [];
  for (const ent of Object.values(state.entities)) {
    if (ent.zone.scope === 'attached' && ent.zone.hostId === hostId) {
      out.push(ent);
    }
  }
  return out;
}

export function getShadowsOf(state: GameState, enemyId: EntityId): CardEntity[] {
  const out: CardEntity[] = [];
  for (const ent of Object.values(state.entities)) {
    if (ent.zone.scope === 'shadow' && ent.zone.enemyId === enemyId) {
      out.push(ent);
    }
  }
  return out;
}

export function isEntityInPlay(entity: CardEntity): boolean {
  if (entity.zone.scope === 'shared') {
    return (
      entity.zone.zone === 'ActiveQuest' ||
      entity.zone.zone === 'StagingArea' ||
      entity.zone.zone === 'ActiveLocation'
    );
  }
  if (entity.zone.scope === 'seat') {
    return (
      entity.zone.zone === 'PlayArea' ||
      entity.zone.zone === 'EngagementArea' ||
      entity.zone.zone === 'ThreatDial' ||
      entity.zone.zone === 'RingBearerZone'
    );
  }
  if (entity.zone.scope === 'attached') {
    return true;
  }
  return false;
}

export function createGameState(config: CreateGameConfig, registry: CardRegistryView): GameState {
  const seatIds = config.seats.map((s) => s.seatId);
  const state = createEmptyGameState({
    tableId: config.tableId,
    scenarioCode: config.scenarioCode,
    seed: config.seed,
    seatIds,
    firstPlayer: config.firstPlayer,
    initialHeading: config.initialHeading,
  });

  // Spawn Quest cards
  if (config.questCodes && config.questCodes.length > 0) {
    const [firstQuest, ...restQuests] = config.questCodes;
    if (firstQuest !== undefined) {
      spawnEntity(state, firstQuest, { scope: 'shared', zone: 'ActiveQuest' }, null, registry.getCard(firstQuest));
    }
    for (const q of restQuests) {
      spawnEntity(state, q, { scope: 'shared', zone: 'QuestDeck' }, null, registry.getCard(q));
    }
  }

  // Spawn Encounter & Caves Decks
  for (const ec of config.encounterDeckCodes ?? []) {
    spawnEntity(state, ec, { scope: 'shared', zone: 'EncounterDeck' }, null, registry.getCard(ec));
  }
  shuffleInPlace(state, state.sharedZones.EncounterDeck);

  for (const cc of config.cavesDeckCodes ?? []) {
    spawnEntity(state, cc, { scope: 'shared', zone: 'CavesDeck' }, null, registry.getCard(cc));
  }
  if (state.sharedZones.CavesDeck.length > 0) {
    shuffleInPlace(state, state.sharedZones.CavesDeck);
  }

  // Spawn Seat Heroes, Ring-bearer + The One Ring, and Player Decks
  for (const sc of config.seats) {
    const seat = state.seats[sc.seatId];
    if (!seat) continue;
    let threatSum = 0;
    for (const hc of sc.heroCodes) {
      const def = registry.getCard(hc);
      const hero = spawnEntity(state, hc, { scope: 'seat', seat: sc.seatId, zone: 'PlayArea' }, sc.seatId, def);
      threatSum += def?.threatCost ?? 0;
      if (sc.ringBearerCode && sc.ringBearerCode === hc) {
        hero.isRingBearer = true;
        if (sc.oneRingCode) {
          const ringDef = registry.getCard(sc.oneRingCode);
          spawnEntity(state, sc.oneRingCode, { scope: 'attached', hostId: hero.entityId }, sc.seatId, ringDef);
        }
      }
    }
    seat.threat = sc.startingThreatOverride ?? threatSum;

    for (const dc of sc.deckCodes) {
      const def = registry.getCard(dc);
      // Keyword 'Encounter' player cards (e.g., Ranger of the North) cannot sit in PlayerDeck; auto set-aside
      if (def?.keywords?.includes('Encounter')) {
        spawnEntity(state, dc, { scope: 'shared', zone: 'SetAside' }, sc.seatId, def);
      } else {
        spawnEntity(state, dc, { scope: 'seat', seat: sc.seatId, zone: 'PlayerDeck' }, sc.seatId, def);
      }
    }
    shuffleInPlace(state, seat.zones.PlayerDeck);
  }

  return state;
}

/** Pure deep clone of `GameState` for dry-runs, undo snapshots, and AI tree search. */
export function cloneGameState(state: GameState): GameState {
  return structuredClone(state);
}

// ============================================================================
// 3. State Redaction (Online Co-op Privacy, Peril Peeking, & Spectator Mode)
// ============================================================================

export type ViewerIdentity =
  | { readonly role: 'seat'; readonly seatId: SeatId }
  | { readonly role: 'spectator' };

export const REDACTED_CARD_CODE = 'REDACTED_HIDDEN_CARD';

/**
 * Produces a privacy-safe copy of `GameState` for a specific seat or spectator:
 * - Other seats' hands are redacted (`REDACTED_HIDDEN_CARD`).
 * - All decks (`PlayerDeck`, `EncounterDeck`, `CavesDeck`) & face-down `Shadow` cards are redacted
 *   UNLESS the viewer is the exact seat actively inspecting `pendingPrompt.privateEntityIds`!
 */
export function redactStateForViewer(state: GameState, viewer: ViewerIdentity): GameState {
  const copy = cloneGameState(state);
  const viewerSeat = viewer.role === 'seat' ? viewer.seatId : null;
  const peekAllowed = new Set<EntityId>(
    copy.pendingPrompt &&
      copy.pendingPrompt.visibility === 'SEAT_ONLY' &&
      viewerSeat !== null &&
      copy.pendingPrompt.seatId === viewerSeat
      ? copy.pendingPrompt.privateEntityIds ?? []
      : []
  );

  for (const ent of Object.values(copy.entities)) {
    if (peekAllowed.has(ent.entityId)) continue;

    let shouldHide = false;
    if (ent.zone.scope === 'seat') {
      if (ent.zone.zone === 'PlayerDeck') shouldHide = true;
      if (ent.zone.zone === 'Hand' && ent.zone.seat !== viewerSeat) shouldHide = true;
    } else if (ent.zone.scope === 'shared') {
      if (ent.zone.zone === 'EncounterDeck' || ent.zone.zone === 'CavesDeck') shouldHide = true;
    } else if (ent.zone.scope === 'shadow' && ent.faceDown) {
      shouldHide = true;
    }

    if (shouldHide) {
      (ent as { code: CardCode }).code = REDACTED_CARD_CODE;
    }
  }

  // Redact SEAT_ONLY prompt options/private IDs for non-owning viewers
  if (
    copy.pendingPrompt &&
    copy.pendingPrompt.visibility === 'SEAT_ONLY' &&
    copy.pendingPrompt.seatId !== viewerSeat
  ) {
    const p: PendingPrompt = {
      ...copy.pendingPrompt,
      description: `Menunggu keputusan privat Pemain ${copy.pendingPrompt.seatId + 1}…`,
      privateEntityIds: [],
      legalOptions: [],
    };
    copy.pendingPrompt = p;
  }

  return copy;
}

// ============================================================================
// 4. Epic Multiplayer Dual-Table Coordinator (MEC113: 2–8 Players, 2 Tables)
// ============================================================================

export interface EpicCoordinatorState {
  readonly epicId: string;
  readonly tableOrder: readonly TableId[];
  readonly tables: Record<TableId, GameState>;
  synchronizedRoundsCompleted: number;
}

export function createEpicCoordinator(
  epicId: string,
  tables: readonly GameState[]
): EpicCoordinatorState {
  const map: Record<TableId, GameState> = {};
  const order: TableId[] = [];
  for (const t of tables) {
    map[t.tableId] = t;
    order.push(t.tableId);
  }
  return {
    epicId,
    tableOrder: order,
    tables: map,
    synchronizedRoundsCompleted: 0,
  };
}

/** True when every non-finished table in an Epic session has reached its end-of-round barrier. */
export function isEpicBarrierReady(epic: EpicCoordinatorState): boolean {
  const activeTables = epic.tableOrder
    .map((id) => epic.tables[id])
    .filter((t): t is GameState => t !== undefined && t.outcome === null);
  return activeTables.length > 0 && activeTables.every((t) => t.atRoundEndBarrier);
}

/**
 * Transfers an entity (such as *The Eye of Sauron* objective in MEC113) cleanly from one table's
 * isolated `GameState` to another table's `GameState` at the synchronization barrier.
 */
export function transferEntityAcrossTables(
  epic: EpicCoordinatorState,
  fromTableId: TableId,
  toTableId: TableId,
  entityId: EntityId,
  targetZone: ZoneId
): EntityId {
  const src = epic.tables[fromTableId];
  const dst = epic.tables[toTableId];
  if (!src || !dst) {
    throw new Error(`Invalid table IDs for cross-table transfer: ${fromTableId} -> ${toTableId}`);
  }
  const ent = src.entities[entityId];
  if (!ent) {
    throw new Error(`Entity ${entityId} not found on source table ${fromTableId}`);
  }

  removeEntityFromZoneList(src, entityId, ent.zone);
  delete src.entities[entityId];

  const newId = dst.nextEntityId++;
  const migrated: CardEntity = {
    ...structuredClone(ent),
    entityId: newId,
    owner: null,
    controller: targetZone.scope === 'seat' ? targetZone.seat : null,
    zone: targetZone,
  };
  dst.entities[newId] = migrated;
  addEntityToZoneList(dst, newId, targetZone);
  src.logMessages.push(`[Epic] ${ent.code} berpindah dari meja ${fromTableId} ke ${toTableId}.`);
  dst.logMessages.push(`[Epic] ${ent.code} tiba di meja ${toTableId}.`);
  return newId;
}

/**
 * Releases the end-of-round synchronization barrier across all tables simultaneously,
 * executing an optional cross-table `Forced:` callback first (e.g. moving *The Eye of Sauron*).
 */
export function releaseEpicRoundBarrier(
  epic: EpicCoordinatorState,
  onBarrierSync?: (epic: EpicCoordinatorState) => void,
  onAdvanceTableRound?: (table: GameState) => void
): boolean {
  if (!isEpicBarrierReady(epic)) return false;
  if (onBarrierSync) onBarrierSync(epic);

  for (const tid of epic.tableOrder) {
    const table = epic.tables[tid];
    if (!table || table.outcome !== null) continue;
    table.atRoundEndBarrier = false;
    table.round += 1;
    if (onAdvanceTableRound) onAdvanceTableRound(table);
  }
  epic.synchronizedRoundsCompleted += 1;
  return true;
}

/** Helper to append a player decision to `state.actionLog` for deterministic Event-Sourcing replay. */
export function recordDecision(state: GameState, decision: PlayerDecision): void {
  state.actionLog.push(decision);
}
