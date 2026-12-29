// Engine V2 — View Projection & Runtime Bridge (`EngineV2` <-> 2D UI `ui.js`/`table.js` & 3D `stage3d.js`)
// Projects any live Solo (1-seat) or Co-op (2–4 seats) table into an isolated V2 `GameState`,
// evaluates all cards through the 5-Layer State Calculator, and provides standalone V2 match creation.

import {
  cardCodeForIndex,
  createFullCatalogRegistry,
  FullCatalogBundle,
  INSTALLED_SCENARIOS,
  RawCardsDataset,
} from './index';
import {
  calculateCommittedQuestTotal,
  calculateStagingThreat,
  getCurrentQuestMode,
  getEffectiveCard,
} from '../engine/layers';
import {
  createEmptyGameState,
  createGameState,
  redactStateForViewer,
  SeatSetupConfig,
  spawnEntity,
  ViewerIdentity,
} from '../engine/state';
import {
  CardEntity,
  EffectiveCard,
  EntityId,
  GameState,
  Keyword,
  PhaseName,
  QuestMode,
  RestrictionKind,
  SeatId,
  Sphere,
  ZoneId,
} from '../engine/types';

/** Structural view of a runtime card object from V1 `S` (Solo or Co-op) for safe strict-typed reading. */
export interface LegacyLiveCard {
  readonly i: number;
  readonly u?: number;
  readonly name?: string;
  readonly type?: string;
  readonly sphere?: string | null;
  readonly ctrl?: number;
  readonly owner?: number;
  readonly t?: boolean;
  readonly q?: boolean;
  readonly d?: number;
  readonly p?: number;
  readonly r?: number;
  readonly time?: number;
  readonly support?: number;
  readonly rush?: number;
  readonly roundW?: number;
  readonly roundX?: number;
  readonly roundF?: number;
  readonly a?: readonly LegacyLiveCard[];
  readonly sh?: readonly LegacyLiveCard[];
  readonly b?: {
    readonly w?: number;
    readonly x?: number;
    readonly f?: number;
    readonly r?: number;
    readonly zero?: boolean;
    readonly sphere?: string;
    readonly sentinel?: boolean;
    readonly feint?: boolean | number | null;
  };
}

export interface LegacyLiveSeat {
  readonly threat?: number;
  readonly out?: boolean;
  readonly hand?: readonly LegacyLiveCard[];
  readonly deck?: readonly LegacyLiveCard[];
  readonly bin?: readonly LegacyLiveCard[];
  readonly dead?: readonly LegacyLiveCard[];
  readonly favorValar?: LegacyLiveCard | null;
  readonly encounterSetAside?: readonly LegacyLiveCard[];
}

export interface LegacyLiveState {
  readonly sc?: number;
  readonly seed?: number;
  readonly round?: number;
  readonly phase?: number;
  readonly setting?: boolean;
  readonly first?: number;
  readonly q?: number;
  readonly progress?: number;
  readonly bonus?: number;
  readonly threat?: number;
  readonly spears?: boolean;
  readonly loc?: LegacyLiveCard | null;
  readonly currentQuest?: LegacyLiveCard | null;
  readonly attacking?: LegacyLiveCard | null;
  readonly favorValar?: LegacyLiveCard | null;
  readonly team?: readonly LegacyLiveCard[];
  readonly stage?: readonly LegacyLiveCard[];
  readonly fight?: readonly LegacyLiveCard[];
  readonly victory?: readonly LegacyLiveCard[];
  readonly hand?: readonly LegacyLiveCard[];
  readonly deck?: readonly LegacyLiveCard[];
  readonly bin?: readonly LegacyLiveCard[];
  readonly dead?: readonly LegacyLiveCard[];
  readonly enc?: readonly LegacyLiveCard[];
  readonly ed?: readonly LegacyLiveCard[];
  readonly encounterSetAside?: readonly LegacyLiveCard[];
  readonly players?: readonly LegacyLiveSeat[];
}

const PHASE_BY_LEGACY_INDEX: readonly PhaseName[] = [
  'Resource',
  'Planning',
  'Quest',
  'Travel',
  'Encounter',
  'Combat',
  'Refresh',
] as const;

let cachedCatalog: FullCatalogBundle | null = null;
let cachedDatasetRef: RawCardsDataset | null = null;

/** Returns (and lazily initializes) the immutable 578-card + 14-scenario TypeScript catalog. */
export function ensureCatalog(explicitDataset?: RawCardsDataset): FullCatalogBundle | null {
  const ds =
    explicitDataset ??
    ((globalThis as unknown as { data?: RawCardsDataset }).data ?? null);
  if (!ds) return cachedCatalog;
  if (cachedCatalog && cachedDatasetRef === ds) return cachedCatalog;
  cachedDatasetRef = ds;
  cachedCatalog = createFullCatalogRegistry(ds);
  return cachedCatalog;
}

export interface TableProjectionOptions {
  readonly dataset?: RawCardsDataset;
  readonly combatTarget?: LegacyLiveCard | null;
  readonly isCoop?: boolean;
  readonly viewer?: ViewerIdentity;
}

export interface TableProjectionResult {
  readonly state: GameState;
  readonly catalog: FullCatalogBundle;
  readonly entityIdByUid: ReadonlyMap<number, EntityId>;
  readonly uidByEntityId: ReadonlyMap<EntityId, number>;
  readonly questMode: QuestMode;
  readonly committedQuestTotal: number;
  readonly stagingThreat: number;
}

function asSeatId(n: number | undefined): SeatId {
  if (n === 1 || n === 2 || n === 3) return n;
  return 0;
}

/**
 * Projects a live Solo or Cooperative game table (`S`) into an isolated, strictly-typed
 * Engine V2 `GameState` and evaluates active lasting/attachment/aura layers.
 */
export function projectLiveTableToV2(
  liveS: LegacyLiveState,
  options?: TableProjectionOptions
): TableProjectionResult | null {
  const catalog = ensureCatalog(options?.dataset);
  if (!catalog || !liveS) return null;

  const isCoop = Boolean(options?.isCoop || Array.isArray(liveS.players));
  const seatCount = isCoop && liveS.players ? Math.min(4, Math.max(1, liveS.players.length)) : 1;
  const seatIds: SeatId[] = Array.from({ length: seatCount }, (_, idx) => asSeatId(idx));
  const scIndex = liveS.sc ?? 0;
  const scMeta = INSTALLED_SCENARIOS[scIndex] ?? INSTALLED_SCENARIOS[0]!;

  const state = createEmptyGameState({
    tableId: isCoop ? 'live-coop-table' : 'live-solo-table',
    scenarioCode: scMeta.code,
    seed: liveS.seed ?? 1,
    seatIds,
    firstPlayer: asSeatId(liveS.first),
  });

  state.round = liveS.round ?? 1;
  state.phase = liveS.setting
    ? 'Setup'
    : PHASE_BY_LEGACY_INDEX[liveS.phase ?? 0] ?? 'Planning';

  const entityIdByUid = new Map<number, EntityId>();
  const uidByEntityId = new Map<EntityId, number>();
  const entityByRef = new Map<LegacyLiveCard, CardEntity>();

  const spawnMapped = (
    c: LegacyLiveCard,
    zone: ZoneId,
    defaultOwner: SeatId | null
  ): CardEntity => {
    const def = catalog.registry.getCard(
      catalog.codeByIndex.get(c.i) ?? cardCodeForIndex(c.i)
    );
    const code = def?.code ?? cardCodeForIndex(c.i);
    const owner = c.owner !== undefined ? asSeatId(c.owner) : defaultOwner;
    const ent = spawnEntity(state, code, zone, owner, def);
    ent.controller = c.ctrl !== undefined ? asSeatId(c.ctrl) : owner;
    ent.exhausted = Boolean(c.t);
    ent.committedToQuest = Boolean(c.q);
    ent.damage = c.d ?? 0;
    ent.progress = c.p ?? 0;
    ent.resources = c.r ?? 0;
    if (typeof c.time === 'number') ent.timeCounters = c.time;

    if (typeof c.u === 'number') {
      entityIdByUid.set(c.u, ent.entityId);
      uidByEntityId.set(ent.entityId, c.u);
    }
    entityByRef.set(c, ent);

    // Spawn attachments recursively
    for (const att of c.a ?? []) {
      const attOwner = att.owner !== undefined ? asSeatId(att.owner) : ent.controller;
      spawnMapped(att, { scope: 'attached', hostId: ent.entityId }, attOwner);
    }
    // Spawn shadow cards on engaged enemies
    for (const sh of c.sh ?? []) {
      spawnMapped(sh, { scope: 'shadow', enemyId: ent.entityId }, null);
    }

    // Translate transient phase/round modifiers (`c.b`, `roundW/X/F`, `rush`, `support`) into V2 LastingEffects!
    const wpDelta = (c.b?.w ?? 0) + (c.roundW ?? 0) + (c.support ?? 0);
    const atkDelta = (c.b?.x ?? 0) + (c.roundX ?? 0) + (c.rush ?? 0) + (c.support ?? 0);
    const defDelta = (c.b?.f ?? 0) + (c.roundF ?? 0) + (c.support ?? 0);
    const thrDelta = c.b?.r ?? 0;
    const zeroThreat = Boolean(c.b?.zero);
    const isBlanked = Boolean((c.b as { blanked?: boolean } | undefined)?.blanked);
    const extraSphere =
      c.b?.sphere && ['Leadership', 'Tactics', 'Spirit', 'Lore'].includes(c.b.sphere)
        ? [c.b.sphere as Sphere]
        : undefined;
    const extraKws: Keyword[] = c.b?.sentinel ? ['Sentinel'] : [];
    const extraRestr: RestrictionKind[] = [];
    const feinted = isCoop
      ? c.b?.feint != null && c.b.feint === c.ctrl
      : Boolean(c.b?.feint);
    if (feinted || (liveS.spears && zone.scope === 'seat' && zone.zone === 'EngagementArea')) {
      extraRestr.push('CANNOT_ATTACK');
    }

    // Note: if printed type was mutated directly on legacy card (`Sword-thain` sets `c.type='Hero'`),
    // V2 derives `effectiveType === 'Hero'` cleanly from attached `#373` at Layer 2!
    if (
      wpDelta !== 0 ||
      atkDelta !== 0 ||
      defDelta !== 0 ||
      thrDelta !== 0 ||
      zeroThreat ||
      isBlanked ||
      extraSphere !== undefined ||
      extraKws.length > 0 ||
      extraRestr.length > 0
    ) {
      state.lastingEffects.push({
        id: state.nextEffectId++,
        sourceEntityId: ent.entityId,
        sourceCode: ent.code,
        label: 'Active Phase/Round Modifier',
        duration: 'EndOfPhase',
        targetEntityIds: [ent.entityId],
        modification: {
          ...(wpDelta !== 0 ? { willpowerDelta: wpDelta } : {}),
          ...(atkDelta !== 0 ? { attackDelta: atkDelta } : {}),
          ...(defDelta !== 0 ? { defenseDelta: defDelta } : {}),
          ...(thrDelta !== 0 ? { threatDelta: thrDelta } : {}),
          ...(zeroThreat ? { setThreat: 0 } : {}),
          ...(isBlanked ? { blankPrintedText: true } : {}),
          ...(extraSphere ? { addSpheres: extraSphere } : {}),
          ...(extraKws.length > 0 ? { addKeywords: extraKws } : {}),
          ...(extraRestr.length > 0 ? { addRestrictions: extraRestr } : {}),
        },
      });
    }

    return ent;
  };

  // 1. Active Main Quest
  if (typeof liveS.q === 'number') {
    const qCode = catalog.codeByIndex.get(liveS.q) ?? cardCodeForIndex(liveS.q);
    const qDef = catalog.registry.getCard(qCode);
    const qEnt = spawnEntity(
      state,
      qCode,
      { scope: 'shared', zone: 'ActiveQuest' },
      null,
      qDef
    );
    qEnt.progress = liveS.progress ?? 0;
  }

  // 2. Victory Display
  for (const vc of liveS.victory ?? []) {
    spawnMapped(vc, { scope: 'shared', zone: 'VictoryDisplay' }, null);
  }

  // 3. Active Location
  if (liveS.loc) {
    spawnMapped(liveS.loc, { scope: 'shared', zone: 'ActiveLocation' }, null);
  }

  // 4. Staging Area & Active Side Quest
  for (const sc of liveS.stage ?? []) {
    const ent = spawnMapped(sc, { scope: 'shared', zone: 'StagingArea' }, null);
    if (liveS.currentQuest && liveS.currentQuest === sc) {
      state.activeQuestTargetId = ent.entityId;
    }
  }

  // 5. Seats, Fellowship (`S.team`), Engaged Enemies (`S.fight`), Hands, Decks, Discards, & Favor of the Valar
  if (isCoop && liveS.players) {
    liveS.players.forEach((ps, idx) => {
      const sid = asSeatId(idx);
      const seat = state.seats[sid];
      if (!seat) return;
      seat.threat = ps.threat ?? 0;
      seat.eliminated = Boolean(ps.out);
      if (ps.favorValar) {
        spawnMapped(ps.favorValar, { scope: 'seat', seat: sid, zone: 'ThreatDial' }, sid);
      }
      for (const hc of ps.hand ?? []) {
        spawnMapped(hc, { scope: 'seat', seat: sid, zone: 'Hand' }, sid);
      }
      for (const dc of ps.deck ?? []) {
        spawnMapped(dc, { scope: 'seat', seat: sid, zone: 'PlayerDeck' }, sid);
      }
      for (const bc of ps.bin ?? []) {
        spawnMapped(bc, { scope: 'seat', seat: sid, zone: 'PlayerDiscard' }, sid);
      }
      for (const deadC of ps.dead ?? []) {
        spawnMapped(deadC, { scope: 'seat', seat: sid, zone: 'DeadPile' }, sid);
      }
      for (const sa of ps.encounterSetAside ?? []) {
        spawnMapped(sa, { scope: 'shared', zone: 'SetAside' }, sid);
      }
    });
  } else {
    const seat0 = state.seats[0];
    if (seat0) {
      seat0.threat = liveS.threat ?? 0;
      if (liveS.favorValar) {
        spawnMapped(liveS.favorValar, { scope: 'seat', seat: 0, zone: 'ThreatDial' }, 0);
      }
      for (const hc of liveS.hand ?? []) {
        spawnMapped(hc, { scope: 'seat', seat: 0, zone: 'Hand' }, 0);
      }
      for (const dc of liveS.deck ?? []) {
        spawnMapped(dc, { scope: 'seat', seat: 0, zone: 'PlayerDeck' }, 0);
      }
      for (const bc of liveS.bin ?? []) {
        spawnMapped(bc, { scope: 'seat', seat: 0, zone: 'PlayerDiscard' }, 0);
      }
      for (const deadC of liveS.dead ?? []) {
        spawnMapped(deadC, { scope: 'seat', seat: 0, zone: 'DeadPile' }, 0);
      }
      for (const sa of liveS.encounterSetAside ?? []) {
        spawnMapped(sa, { scope: 'shared', zone: 'SetAside' }, 0);
      }
    }
  }

  for (const ch of liveS.team ?? []) {
    const sid = asSeatId(ch.ctrl);
    spawnMapped(ch, { scope: 'seat', seat: sid, zone: 'PlayArea' }, sid);
  }

  for (const foe of liveS.fight ?? []) {
    const sid = asSeatId(foe.ctrl);
    spawnMapped(foe, { scope: 'seat', seat: sid, zone: 'EngagementArea' }, null);
  }

  for (const ec of liveS.enc ?? []) {
    spawnMapped(ec, { scope: 'shared', zone: 'EncounterDeck' }, null);
  }
  for (const edc of liveS.ed ?? []) {
    spawnMapped(edc, { scope: 'shared', zone: 'EncounterDiscard' }, null);
  }

  if (liveS.attacking) {
    const atkEnt = entityByRef.get(liveS.attacking);
    if (atkEnt) state.attackingEnemyId = atkEnt.entityId;
  }
  if (options?.combatTarget) {
    const tgtEnt = entityByRef.get(options.combatTarget);
    if (tgtEnt) state.combatTargetEnemyId = tgtEnt.entityId;
  }

  const finalState = options?.viewer ? redactStateForViewer(state, options.viewer) : state;

  return {
    state: finalState,
    catalog,
    entityIdByUid,
    uidByEntityId,
    questMode: getCurrentQuestMode(finalState, catalog.registry),
    committedQuestTotal: calculateCommittedQuestTotal(finalState, catalog.registry),
    stagingThreat: calculateStagingThreat(finalState, catalog.registry) + (liveS.bonus ?? 0),
  };
}

/** Evaluates a single live card on the table through Engine V2's 5-Layer Calculator. */
export function inspectLiveCardV2(
  liveS: LegacyLiveState,
  liveCard: LegacyLiveCard,
  options?: TableProjectionOptions
): EffectiveCard | null {
  if (!liveS || !liveCard || typeof liveCard.u !== 'number') return null;
  const proj = projectLiveTableToV2(liveS, options);
  if (!proj) return null;
  const eid = proj.entityIdByUid.get(liveCard.u);
  if (eid === undefined) return null;
  return getEffectiveCard(proj.state, proj.catalog.registry, eid);
}

const RESTRICTION_LABELS_ID: Readonly<Record<RestrictionKind, string>> = {
  CANNOT_READY: 'Tak dapat siap',
  CANNOT_EXHAUST: 'Tak dapat lelah',
  CANNOT_ATTACK: 'Tak dapat menyerang',
  CANNOT_DEFEND: 'Tak dapat bertahan',
  CANNOT_COMMIT_TO_QUEST: 'Tak dapat ikut misi',
  CANNOT_TAKE_DAMAGE: 'Kebal luka',
  CANNOT_HEAL: 'Tak dapat dipulihkan',
  CANNOT_LEAVE_STAGING_AREA: 'Tertahan di area ancaman',
  CANNOT_HAVE_ATTACHMENTS: 'Tanpa perlengkapan',
  CANNOT_HAVE_RESTRICTED_ATTACHMENTS: 'Tanpa perlengkapan Restricted',
  CANNOT_DRAW_CARDS: 'Tak dapat menarik kartu',
  CANNOT_GAIN_RESOURCES: 'Tak dapat menambah bekal',
  CANNOT_REDUCE_THREAT: 'Tak dapat menurunkan ancaman',
  CANNOT_CANCEL_ENCOUNTER_EFFECTS: 'Efek pertemuan tak dapat dibatalkan',
  CANNOT_PLAY_CARDS: 'Tak dapat memainkan kartu',
  CANNOT_BE_DESTROYED: 'Tak dapat dihancurkan',
  IMMUNE_TO_PLAYER_CARD_EFFECTS: 'Kebal efek kartu pemain',
  IMMUNE_TO_ENCOUNTER_EFFECTS: 'Kebal efek pertemuan',
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a concise Indonesian 5-Layer Engine V2 breakdown for the card inspection dialog
 * (used in Solo 2D `ui.js`, Co-op 2D `table.js`, and 3D `stage3d.js` right-click/tap inspection).
 */
export function renderV2LayerSummaryHtml(
  liveS: LegacyLiveState,
  liveCard: LegacyLiveCard,
  options?: TableProjectionOptions
): string {
  const eff = inspectLiveCardV2(liveS, liveCard, options);
  if (!eff) return '';

  const badges: string[] = [`<code>${escapeHtml(eff.code)}</code>`];
  if (eff.effectiveType !== eff.printedType) {
    badges.push(`Tipe efektif: <b>${escapeHtml(eff.effectiveType)}</b> (cetak: ${escapeHtml(eff.printedType)})`);
  }
  if (eff.spheres.length > 1) {
    badges.push(`Bidang: <b>${escapeHtml(eff.spheres.join(' + '))}</b>`);
  }
  if (eff.isTextBlanked) {
    badges.push('<b>Teks tercetak nonaktif (Blank)</b>');
  }
  if (eff.questMode !== 'Willpower') {
    badges.push(`Mode misi: <b>${escapeHtml(eff.questMode)}</b>`);
  }
  for (const r of eff.restrictions) {
    badges.push(escapeHtml(RESTRICTION_LABELS_ID[r]));
  }

  // Only surface the V2 layer block when there are interesting active layer mutations/restrictions,
  // OR always show a compact 1-line verified tag on board cards with mutations
  if (badges.length <= 1) return '';
  return `<div class="whyStats v2LayerBox"><div class="cap">Kalkulasi 5-Lapis (Engine V2 · TS)</div><p>${badges.join(' &nbsp;·&nbsp; ')}</p></div>`;
}

/**
 * Creates a standalone Engine V2 `GameState` directly from numeric indices in `cards.json` (`MEC101–MEC108`),
 * enabling pure-V2 scenario execution for 1–4 seats without touching V1 `engine.js`.
 */
export function createV2MatchFromCatalog(params: {
  readonly dataset?: RawCardsDataset;
  readonly scenarioIndex: number;
  readonly seed: number;
  readonly seats: readonly {
    readonly seatId: SeatId;
    readonly heroIndices: readonly number[];
    readonly deckIndices: readonly number[];
  }[];
  readonly encounterIndices?: readonly number[];
}): { readonly state: GameState; readonly catalog: FullCatalogBundle } {
  const catalog = ensureCatalog(params.dataset);
  if (!catalog) {
    throw new Error('Card catalog dataset is not loaded');
  }
  const scMeta = INSTALLED_SCENARIOS[params.scenarioIndex] ?? INSTALLED_SCENARIOS[0];
  if (!scMeta) {
    throw new Error(`Invalid scenarioIndex ${params.scenarioIndex}`);
  }
  const questCodes = scMeta.questCardIndices.map(
    (idx) => catalog.codeByIndex.get(idx) ?? cardCodeForIndex(idx)
  );
  const encounterDeckCodes = (params.encounterIndices ?? []).map(
    (idx) => catalog.codeByIndex.get(idx) ?? cardCodeForIndex(idx)
  );
  const seatConfigs: SeatSetupConfig[] = params.seats.map((s) => ({
    seatId: s.seatId,
    heroCodes: s.heroIndices.map((idx) => catalog.codeByIndex.get(idx) ?? cardCodeForIndex(idx)),
    deckCodes: s.deckIndices.map((idx) => catalog.codeByIndex.get(idx) ?? cardCodeForIndex(idx)),
  }));

  const state = createGameState(
    {
      scenarioCode: scMeta.code,
      seed: params.seed,
      seats: seatConfigs,
      questCodes,
      encounterDeckCodes,
    },
    catalog.registry
  );
  return { state, catalog };
}
