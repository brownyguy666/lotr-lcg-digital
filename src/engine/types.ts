// Engine V2 — Complete Type Algebra for LOTR LCG Revised (MEC101–MEC115, 1,193 unique cards)
// Strict mode + Discriminated Unions + Exhaustive `assertNever` checks. Zero global mutable state.
// 100% JSON-serializable `GameState` & `ContinuationStep[]` (safe across structuredClone & HTTP/WebSocket).

export type EntityId = number;
export type CardCode = string;
export type SeatId = 0 | 1 | 2 | 3;
export type TableId = string;

/** JSON-serializable payload primitive for mid-effect prompt continuations. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Exhaustiveness helper — causes a compile-time error if any union variant is unhandled. */
export function assertNever(x: never, msg = 'Unhandled discriminated union variant'): never {
  throw new Error(`${msg}: ${JSON.stringify(x)}`);
}

// ============================================================================
// 1. All 16 Official Card Types (MEC101–MEC115) & Spheres
// ============================================================================

export type PlayerCardType =
  | 'Hero'
  | 'Ally'
  | 'Attachment'
  | 'Event'
  | 'Treasure'
  | 'Player Side Quest';

export type EncounterCardType =
  | 'Location'
  | 'Enemy'
  | 'Treachery'
  | 'Quest'
  | 'Campaign'
  | 'Objective'
  | 'Ship-Objective'
  | 'Objective-Ally'
  | 'Encounter Side Quest'
  | 'Ship-Enemy';

export type CardType = PlayerCardType | EncounterCardType;

export const PLAYER_CARD_TYPES: readonly PlayerCardType[] = [
  'Hero',
  'Ally',
  'Attachment',
  'Event',
  'Treasure',
  'Player Side Quest',
] as const;

export const ENCOUNTER_CARD_TYPES: readonly EncounterCardType[] = [
  'Location',
  'Enemy',
  'Treachery',
  'Quest',
  'Campaign',
  'Objective',
  'Ship-Objective',
  'Objective-Ally',
  'Encounter Side Quest',
  'Ship-Enemy',
] as const;

export type Sphere =
  | 'Leadership'
  | 'Tactics'
  | 'Spirit'
  | 'Lore'
  | 'Neutral'
  | 'Baggins'
  | 'Fellowship';

export type CardCategory =
  | 'hero'
  | 'player'
  | 'encounter'
  | 'quest'
  | 'campaign'
  | 'boon'
  | 'burden'
  | 'token';

export type Keyword =
  | 'Surge'
  | 'Doomed'
  | 'Guarded'
  | 'Peril'
  | 'Battle'
  | 'Siege'
  | 'Ranged'
  | 'Sentinel'
  | 'Restricted'
  | 'Permanent'
  | 'Encounter'
  | 'Victory'
  | 'Indestructible'
  | 'Deep'
  | 'Time'
  | 'Archery'
  | 'Regenerate'
  | 'Secrecy'
  | 'Valour'
  | 'Boarding'
  | 'Safe'
  | 'Capture'
  | 'Hide'
  | 'Toughness';

// ============================================================================
// 2. Zones, Sub-Systems (Compass Heading, Quest Mode, Phases)
// ============================================================================

export type SharedZone =
  | 'QuestDeck'
  | 'ActiveQuest'
  | 'StagingArea'
  | 'ActiveLocation'
  | 'EncounterDeck'
  | 'EncounterDiscard'
  | 'CavesDeck'
  | 'CavesDiscard'
  | 'VictoryDisplay'
  | 'CampaignPool'
  | 'SetAside'
  | 'RemovedFromGame';

export type SeatZone =
  | 'PlayArea'
  | 'EngagementArea'
  | 'Hand'
  | 'PlayerDeck'
  | 'PlayerDiscard'
  | 'DeadPile'
  | 'ThreatDial'
  | 'RingBearerZone';

export type ZoneId =
  | { readonly scope: 'shared'; readonly zone: SharedZone }
  | { readonly scope: 'seat'; readonly seat: SeatId; readonly zone: SeatZone }
  | { readonly scope: 'attached'; readonly hostId: EntityId }
  | { readonly scope: 'shadow'; readonly enemyId: EntityId };

export type CompassHeading =
  | 'OnCourse'
  | 'SlightlyOffCourse'
  | 'OffCourse'
  | 'BadlyOffCourse';

export type QuestMode = 'Willpower' | 'Battle' | 'Siege';

export type PhaseName =
  | 'Setup'
  | 'Resource'
  | 'Planning'
  | 'Quest'
  | 'Travel'
  | 'Encounter'
  | 'Combat'
  | 'Refresh';

// ============================================================================
// 3. Restrictions ('Cannot' & 'Immune') & 5-Layer Modifiers
// ============================================================================

export type RestrictionKind =
  | 'CANNOT_READY'
  | 'CANNOT_EXHAUST'
  | 'CANNOT_ATTACK'
  | 'CANNOT_DEFEND'
  | 'CANNOT_COMMIT_TO_QUEST'
  | 'CANNOT_TAKE_DAMAGE'
  | 'CANNOT_HEAL'
  | 'CANNOT_LEAVE_STAGING_AREA'
  | 'CANNOT_HAVE_ATTACHMENTS'
  | 'CANNOT_HAVE_RESTRICTED_ATTACHMENTS'
  | 'CANNOT_DRAW_CARDS'
  | 'CANNOT_GAIN_RESOURCES'
  | 'CANNOT_REDUCE_THREAT'
  | 'CANNOT_CANCEL_ENCOUNTER_EFFECTS'
  | 'CANNOT_PLAY_CARDS'
  | 'CANNOT_BE_DESTROYED'
  | 'IMMUNE_TO_PLAYER_CARD_EFFECTS'
  | 'IMMUNE_TO_ENCOUNTER_EFFECTS';

export type LastingDuration =
  | 'EndOfPhase'
  | 'EndOfQuest'
  | 'EndOfCombat'
  | 'EndOfRound'
  | 'WhileResolving'
  | 'Permanent';

export interface StatModification {
  readonly willpowerDelta?: number;
  readonly attackDelta?: number;
  readonly defenseDelta?: number;
  readonly hitPointsDelta?: number;
  readonly threatDelta?: number;
  readonly questPointsDelta?: number;
  readonly costDelta?: number;
  readonly setAttack?: number;
  readonly setDefense?: number;
  readonly setThreat?: number;
  readonly minWillpowerFloor?: number;
  readonly doesNotExhaustToQuest?: boolean;
  readonly doesNotExhaustToDefend?: boolean;
  readonly doesNotExhaustToAttack?: boolean;
  readonly addKeywords?: readonly Keyword[];
  readonly addTraits?: readonly string[];
  readonly addSpheres?: readonly Sphere[];
  readonly setCardType?: CardType;
  readonly setController?: SeatId;
  readonly gainsResourceInResourcePhase?: boolean;
  readonly blankPrintedText?: boolean;
  readonly virtualEngagedWithSeats?: readonly SeatId[];
  readonly addRestrictions?: readonly RestrictionKind[];
  readonly setQuestMode?: QuestMode;
}

/** Serializable lasting modifier stored in GameState (survives even if source card leaves play). */
export interface LastingEffect {
  readonly id: number;
  readonly sourceEntityId: EntityId | null;
  readonly sourceCode: CardCode | null;
  readonly label: string;
  readonly duration: LastingDuration;
  readonly targetEntityIds?: readonly EntityId[];
  readonly targetSeats?: readonly SeatId[];
  readonly modification: StatModification;
}

/**
 * Pure Layer-2 Snapshot (L0 Printed + L1 Text Blanking + L2 Type/Sphere/Trait/Control/VirtualEngagement).
 * Safe to query from inside Layer 3 (`STAT_AND_KEYWORD`) & Layer 4 (`FLOOR_CAP_CANNOT`) with ZERO risk of infinite recursion!
 */
export interface Layer2Snapshot {
  readonly entityId: EntityId;
  readonly code: CardCode;
  readonly numericId: number;
  readonly title: string;
  readonly printedType: CardType;
  readonly effectiveType: CardType;
  readonly spheres: ReadonlySet<Sphere>;
  readonly traits: ReadonlySet<string>;
  readonly printedKeywords: ReadonlySet<Keyword>;
  readonly isUnique: boolean;
  readonly isTextBlanked: boolean;
  readonly owner: SeatId | null;
  readonly controller: SeatId | null;
  readonly gainsResourceOverride?: boolean;
  readonly virtualEngagedSeats: ReadonlySet<SeatId>;
}

/** Derived effective view of a CardEntity produced by the 5-Layer Calculator. */
export interface EffectiveCard {
  readonly entityId: EntityId;
  readonly code: CardCode;
  readonly numericId: number;
  readonly title: string;
  readonly printedType: CardType;
  readonly effectiveType: CardType;
  readonly spheres: readonly Sphere[];
  readonly traits: readonly string[];
  readonly keywords: readonly Keyword[];
  readonly keywordValues: Readonly<Record<string, number>>;
  readonly isUnique: boolean;
  readonly isTextBlanked: boolean;
  readonly owner: SeatId | null;
  readonly controller: SeatId | null;
  readonly willpower: number;
  readonly attack: number;
  readonly defense: number;
  readonly hitPoints: number;
  readonly remainingHitPoints: number;
  readonly threat: number;
  readonly engagementCost: number;
  readonly resourceCost: number;
  readonly questPoints: number;
  readonly victoryPoints: number;
  readonly gainsResourceInResourcePhase: boolean;
  readonly doesNotExhaustToQuest: boolean;
  readonly doesNotExhaustToDefend: boolean;
  readonly doesNotExhaustToAttack: boolean;
  readonly questMode: QuestMode;
  readonly restrictions: ReadonlySet<RestrictionKind>;
  readonly virtualEngagedSeats: ReadonlySet<SeatId>;
}

// ============================================================================
// 4. Atomic Intents & Serializable Interactive Script Steps (Discriminated Unions)
// ============================================================================

export type EffectOrigin = 'player' | 'encounter' | 'framework';

export interface IntentMeta {
  readonly sourceEntityId?: EntityId | null;
  readonly sourceSeat?: SeatId | null;
  readonly origin?: EffectOrigin;
  readonly uncancelable?: boolean;
}

export type AtomicIntent =
  | (IntentMeta & { readonly type: 'DEAL_DAMAGE'; readonly targetId: EntityId; readonly amount: number })
  | (IntentMeta & { readonly type: 'HEAL_DAMAGE'; readonly targetId: EntityId; readonly amount: number })
  | (IntentMeta & { readonly type: 'PLACE_PROGRESS'; readonly targetId: EntityId; readonly amount: number })
  | (IntentMeta & { readonly type: 'CHANGE_THREAT'; readonly seat: SeatId; readonly delta: number })
  | (IntentMeta & { readonly type: 'ELIMINATE_SEAT'; readonly seat: SeatId; readonly reason: string })
  | (IntentMeta & { readonly type: 'DEFEAT_ALL'; readonly reason: string })
  | (IntentMeta & { readonly type: 'WIN_ALL'; readonly reason: string })
  | (IntentMeta & { readonly type: 'MOVE_ENTITY'; readonly entityId: EntityId; readonly to: ZoneId })
  | (IntentMeta & { readonly type: 'ATTACH_ENTITY'; readonly attachmentId: EntityId; readonly hostId: EntityId })
  | (IntentMeta & { readonly type: 'ATTACH_TO_DIAL'; readonly attachmentId: EntityId; readonly seat: SeatId })
  | (IntentMeta & { readonly type: 'READY_ENTITY'; readonly entityId: EntityId })
  | (IntentMeta & { readonly type: 'EXHAUST_ENTITY'; readonly entityId: EntityId })
  | (IntentMeta & { readonly type: 'ADD_RESOURCES'; readonly entityId: EntityId; readonly amount: number })
  | (IntentMeta & { readonly type: 'SPEND_RESOURCES'; readonly entityId: EntityId; readonly amount: number })
  | (IntentMeta & { readonly type: 'DRAW_CARDS'; readonly seat: SeatId; readonly count: number })
  | (IntentMeta & { readonly type: 'DISCARD_CARD'; readonly entityId: EntityId })
  | (IntentMeta & { readonly type: 'ENGAGE_ENEMY'; readonly enemyId: EntityId; readonly seat: SeatId })
  | (IntentMeta & { readonly type: 'COMMIT_CHARACTER'; readonly entityId: EntityId; readonly seat: SeatId })
  | (IntentMeta & { readonly type: 'REVEAL_ENCOUNTER'; readonly seat: SeatId })
  | (IntentMeta & {
      readonly type: 'WHEN_REVEALED_EFFECT';
      readonly entityId: EntityId;
      readonly seat: SeatId;
      /** Explicit serializable UID so cancel interrupts work across JSON.stringify/parse & structuredClone! */
      readonly eventUid: number;
      readonly cancelChecked?: boolean;
      readonly canceled?: boolean;
    })
  | (IntentMeta & { readonly type: 'SHIFT_HEADING'; readonly direction: 'WORSE' | 'BETTER'; readonly steps: number })
  | (IntentMeta & { readonly type: 'PERFORM_SAILING_TEST'; readonly committedCharacterIds: readonly EntityId[] })
  | (IntentMeta & { readonly type: 'TICK_TIME_COUNTERS'; readonly entityId?: EntityId })
  | (IntentMeta & {
      readonly type: 'APPLY_LASTING_EFFECT';
      readonly label: string;
      readonly duration: LastingDuration;
      readonly targetEntityIds?: readonly EntityId[];
      readonly targetSeats?: readonly SeatId[];
      readonly modification: StatModification;
    });

export type AtomicIntentType = AtomicIntent['type'];

export type TargetFilterIntentKind =
  | 'DEAL_DAMAGE'
  | 'HEAL_DAMAGE'
  | 'PLACE_PROGRESS'
  | 'READY_ENTITY'
  | 'EXHAUST_ENTITY'
  | 'ATTACH_ENTITY'
  | 'ENGAGE_ENEMY'
  | 'ANY';

/** JSON-serializable mid-effect prompt specification (zero JS closures stored in GameState!). */
export type CardPromptSpec =
  | {
      readonly kind: 'PROMPT_TARGETS';
      readonly sourceEntityId: EntityId;
      readonly handlerId: string;
      readonly seat: SeatId;
      readonly title: string;
      readonly description: string;
      readonly candidateEntityIds: readonly EntityId[];
      readonly filterForIntent?: TargetFilterIntentKind;
      readonly origin?: EffectOrigin;
      readonly optional?: boolean;
      readonly visibility?: PromptVisibility;
      readonly payload?: Readonly<Record<string, JsonValue>>;
    }
  | {
      readonly kind: 'PROMPT_CHOICE';
      readonly sourceEntityId: EntityId;
      readonly handlerId: string;
      readonly seat: SeatId;
      readonly title: string;
      readonly description: string;
      readonly choices: readonly {
        readonly choiceId: string;
        readonly label: string;
        readonly entityId?: EntityId;
        readonly targetSeat?: SeatId;
      }[];
      readonly optional?: boolean;
      readonly visibility?: PromptVisibility;
      readonly privateEntityIds?: readonly EntityId[];
      readonly payload?: Readonly<Record<string, JsonValue>>;
    };

/** Declarative step returned by card actions, triggers, `onPlay`, `whenRevealed`, `travelCost`, or `shadowEffect`. */
export type ScriptStep =
  | AtomicIntent
  | { readonly type: 'SCRIPT_PROMPT'; readonly prompt: CardPromptSpec };

export interface ResolvedEventRecord {
  readonly eventId: number;
  readonly intent: AtomicIntent;
  readonly status: 'RESOLVED' | 'BLOCKED_CANNOT_OR_IMMUNE' | 'CANCELED' | 'REPLACED';
  readonly reason?: string;
}

// ============================================================================
// 5. Explicit Serializable PendingPrompt & ContinuationStack (Event Sourcing)
// ============================================================================

export type PromptVisibility = 'PUBLIC' | 'SEAT_ONLY';

export type PromptKind =
  | 'CHOICE'
  | 'TARGET'
  | 'ORDER_SIMULTANEOUS_FORCED'
  | 'CANCEL_INTERRUPT'
  | 'RESPONSE_WINDOW'
  | 'ACTION_WINDOW'
  | 'PLANNING_ACTION'
  | 'QUEST_SELECT_TARGET'
  | 'QUEST_COMMIT'
  | 'TRAVEL_CHOICE'
  | 'OPTIONAL_ENGAGE'
  | 'ENGAGEMENT_TIEBREAKER'
  | 'COMBAT_DECLARE_DEFENDER'
  | 'COMBAT_ASSIGN_UNDEFENDED'
  | 'COMBAT_CHOOSE_ENEMY'
  | 'COMBAT_DECLARE_ATTACKERS'
  | 'SAILING_COMMIT';

export interface PromptOption {
  readonly optionId: string;
  readonly label: string;
  readonly entityId?: EntityId;
  readonly targetSeat?: SeatId;
  readonly triggerId?: string;
  readonly isPass?: boolean;
}

export type ContinuationStep =
  | { readonly kind: 'INTENT'; readonly intent: AtomicIntent }
  | { readonly kind: 'CARD_SCRIPT_PROMPT'; readonly spec: CardPromptSpec }
  | { readonly kind: 'CLEAR_WHILE_RESOLVING'; readonly effectId: number }
  | {
      readonly kind: 'RUN_TRIGGER';
      readonly sourceEntityId: EntityId;
      readonly triggerId: string;
      readonly seat: SeatId;
      readonly triggeringEvent: AtomicIntent;
    }
  | {
      readonly kind: 'OFFER_FORCED_BATCH';
      readonly items: readonly PendingTriggerRef[];
      readonly triggeringEvent: AtomicIntent;
    }
  | {
      readonly kind: 'OFFER_RESPONSES';
      readonly items: readonly PendingTriggerRef[];
      readonly triggeringEvent: AtomicIntent;
    }
  | {
      readonly kind: 'ACTION_WINDOW_LOOP';
      readonly windowId: string;
      readonly nextSeat: SeatId;
      readonly consecutivePasses: number;
    }
  | {
      readonly kind: 'SAILING_PEEK_RESOLUTION';
      readonly lookCount: number;
      readonly committedIds: readonly EntityId[];
    }
  // --- Full 7-Phase Interactive Framework Steps (100% JSON-serializable!) ---
  | { readonly kind: 'PLANNING_SEAT_LOOP'; readonly remainingSeats: readonly SeatId[] }
  | {
      readonly kind: 'PLANNING_ATTACH_HOST';
      readonly seat: SeatId;
      readonly attachmentId: EntityId;
      readonly candidateHostIds: readonly EntityId[];
      readonly remainingSeats: readonly SeatId[];
    }
  | { readonly kind: 'QUEST_CHOOSE_ACTIVE_QUEST' }
  | { readonly kind: 'QUEST_COMMIT_SEAT_LOOP'; readonly remainingSeats: readonly SeatId[] }
  | { readonly kind: 'TRAVEL_PHASE_PROMPT' }
  | {
      readonly kind: 'OPTIONAL_ENGAGE_SEAT_LOOP';
      readonly remainingSeats: readonly SeatId[];
      readonly engagedCountForCurrentSeat?: number;
    }
  | {
      readonly kind: 'ENGAGEMENT_CHECK_LOOP';
      readonly nextSeat: SeatId;
      readonly consecutivePasses: number;
    }
  | {
      readonly kind: 'COMBAT_ENEMY_ATTACK_QUEUE';
      readonly remainingAttacks: readonly { readonly enemyId: EntityId; readonly defendingSeat: SeatId }[];
    }
  | {
      readonly kind: 'COMBAT_RESOLVE_SINGLE_ENEMY_ATTACK';
      readonly enemyId: EntityId;
      readonly defendingSeat: SeatId;
      readonly stage: 'DECLARE_DEFENDER' | 'REVEAL_SHADOW' | 'APPLY_DAMAGE';
      readonly defenderId: EntityId | null;
    }
  | {
      readonly kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP';
      readonly remainingSeats: readonly SeatId[];
      readonly attackedEnemyIdsThisSeat: readonly EntityId[];
    }
  | {
      readonly kind: 'COMBAT_DECLARE_ATTACKERS_STEP';
      readonly attackingSeat: SeatId;
      readonly targetEnemyId: EntityId;
      readonly selectedAttackerIds: readonly EntityId[];
      readonly remainingSeats: readonly SeatId[];
      readonly attackedEnemyIdsThisSeat: readonly EntityId[];
    };

export interface PendingTriggerRef {
  readonly sourceEntityId: EntityId;
  readonly sourceCode: CardCode;
  readonly triggerId: string;
  readonly label: string;
  readonly seat: SeatId;
  readonly costResourceEntityId?: EntityId;
  readonly costResourceAmount?: number;
  readonly discardSelfFromHand?: boolean;
}

export interface PendingPrompt {
  readonly promptId: number;
  readonly seatId: SeatId;
  readonly kind: PromptKind;
  readonly visibility: PromptVisibility;
  readonly perilLocked: boolean;
  readonly title: string;
  readonly description: string;
  readonly privateEntityIds?: readonly EntityId[];
  readonly legalOptions: readonly PromptOption[];
}

export interface PlayerDecision {
  readonly promptId: number;
  readonly seatId: SeatId;
  readonly optionId: string;
}

// ============================================================================
// 6. Step-Queue Phase Scheduler & Flat Serializable GameState
// ============================================================================

export type PhaseStepItem =
  | { readonly stepId: string; readonly phase: PhaseName; readonly kind: 'FRAMEWORK'; readonly op: FrameworkStepOp }
  | { readonly stepId: string; readonly phase: PhaseName; readonly kind: 'ACTION_WINDOW'; readonly windowId: string }
  | { readonly stepId: string; readonly phase: PhaseName; readonly kind: 'CUSTOM_HOOK'; readonly hookId: string; readonly label: string };

export type FrameworkStepOp =
  | 'RESOURCE_COLLECT_AND_DRAW'
  | 'PLANNING_MAIN'
  | 'QUEST_COMMIT_CHARACTERS'
  | 'QUEST_STAGING_REVEAL'
  | 'QUEST_RESOLVE_PROGRESS'
  | 'TRAVEL_CHOOSE_LOCATION'
  | 'ENCOUNTER_OPTIONAL_ENGAGE'
  | 'ENCOUNTER_ENGAGEMENT_CHECKS'
  | 'COMBAT_DEAL_SHADOW_CARDS'
  | 'COMBAT_RESOLVE_ENEMY_ATTACKS'
  | 'COMBAT_RESOLVE_PLAYER_ATTACKS'
  | 'REFRESH_READY_AND_THREAT'
  | 'REFRESH_PASS_FIRST_PLAYER'
  | 'REFRESH_END_ROUND_BARRIER';

export interface CardEntity {
  readonly entityId: EntityId;
  readonly code: CardCode;
  readonly owner: SeatId | null;
  controller: SeatId | null;
  zone: ZoneId;
  exhausted: boolean;
  committedToQuest: boolean;
  damage: number;
  progress: number;
  resources: number;
  timeCounters: number;
  faceDown: boolean;
  isRingBearer: boolean;
  sailingSuccessIcon: boolean;
}

export interface SeatState {
  readonly seatId: SeatId;
  threat: number;
  eliminated: boolean;
  eliminationReason?: string;
  readonly zones: Record<SeatZone, EntityId[]>;
}

export interface GameOutcome {
  readonly result: 'WIN' | 'LOSS';
  readonly reason: string;
}

export interface GameState {
  readonly tableId: TableId;
  readonly scenarioCode: string;
  readonly initialSeed: number;
  rngState: number;
  nextEntityId: number;
  nextEffectId: number;
  nextPromptId: number;
  nextEventId: number;
  round: number;
  phase: PhaseName;
  firstPlayer: SeatId;
  readonly seatOrder: readonly SeatId[];
  readonly seats: Record<number, SeatState>;
  readonly sharedZones: Record<SharedZone, EntityId[]>;
  readonly entities: Record<EntityId, CardEntity>;
  activeQuestTargetId: EntityId | null;
  attackingEnemyId: EntityId | null;
  combatTargetEnemyId: EntityId | null;
  heading: CompassHeading | null;
  perilSeat: SeatId | null;
  actionWindowsForbidden: boolean;
  atRoundEndBarrier: boolean;
  lastingEffects: LastingEffect[];
  stepQueue: PhaseStepItem[];
  continuationStack: ContinuationStep[];
  pendingPrompt: PendingPrompt | null;
  outcome: GameOutcome | null;
  eventHistory: ResolvedEventRecord[];
  actionLog: PlayerDecision[];
  logMessages: string[];
}

// ============================================================================
// 7. Printed Card Definition & Declarative Card/Scenario DSL Interfaces
// ============================================================================

export interface MinimalCardRegistry {
  getCard(code: CardCode): CardDefinition | undefined;
}

export interface PrintedCardStats {
  readonly sphere?: Sphere;
  readonly threatCost?: number;
  readonly resourceCost?: number;
  readonly engagementCost?: number;
  readonly willpower?: number;
  readonly attack?: number;
  readonly defense?: number;
  readonly hitPoints?: number;
  readonly threat?: number;
  readonly questPoints?: number;
  readonly victoryPoints?: number;
  readonly timeX?: number;
  readonly sailingSuccess?: boolean;
}

export interface CardLayerContext {
  readonly state: GameState;
  readonly registry: MinimalCardRegistry;
  readonly self: CardEntity;
  readonly attachedHost: CardEntity | null;
  /** Pure Layer-2 snapshot of any entity (type, spheres, traits, blanking, virtual engagement) — safe from Layer 3/4 with zero recursion! */
  readonly l2: (entityOrId: CardEntity | EntityId) => Layer2Snapshot;
  /** Counts enemies engaged with `seat` (both physical EngagementArea AND virtual engagement such as Watcher in the Water!). */
  readonly countEngagedEnemies: (seat: SeatId | null) => number;
}

export interface ContinuousLayerRule {
  readonly layer: 'TEXT_BLANKING' | 'TYPE_SPHERE_CONTROL' | 'STAT_AND_KEYWORD' | 'FLOOR_CAP_CANNOT';
  readonly whileAttached?: boolean;
  readonly appliesTo?: (ctx: CardLayerContext, candidate: CardEntity) => boolean;
  readonly apply: (ctx: CardLayerContext, candidate: CardEntity) => StatModification;
}

export interface ReplacementContext {
  readonly state: GameState;
  readonly registry: MinimalCardRegistry;
  readonly self: CardEntity;
  readonly intent: AtomicIntent;
}

export interface ReplacementRule {
  readonly id: string;
  readonly matches: (ctx: ReplacementContext) => boolean;
  /** Returns replacement steps to execute INSTEAD of `ctx.intent`. */
  readonly replace: (ctx: ReplacementContext) => readonly ScriptStep[];
}

export type TriggerKind = 'Forced' | 'Response' | 'ConstantDefeatCheck';

export type TriggerTiming =
  | 'AFTER_INTENT_RESOLVED'
  | 'WHEN_REVEALED_EFFECT_WOULD_RESOLVE'
  | 'ON_TIME_DEPLETED'
  | 'ON_LEAVE_PLAY';

export interface TriggerContext {
  readonly state: GameState;
  readonly registry: MinimalCardRegistry;
  readonly self: CardEntity;
  readonly seat: SeatId;
  readonly event: AtomicIntent;
}

export interface CardTriggerRule {
  readonly id: string;
  readonly kind: TriggerKind;
  readonly timing: TriggerTiming;
  /** Zones from which this trigger is active (defaults to in-play zones; Events in Hand can specify `'Hand'`). */
  readonly activeZones?: readonly (SharedZone | SeatZone | 'Attached')[];
  readonly resourceCost?: number;
  readonly discardSelfFromHand?: boolean;
  readonly condition: (ctx: TriggerContext) => boolean;
  readonly resolve: (ctx: TriggerContext) => readonly ScriptStep[];
}

export interface CardActionRule {
  readonly id: string;
  readonly label: string;
  readonly phaseRestriction?: PhaseName;
  readonly valourRequired?: boolean;
  readonly condition: (state: GameState, self: CardEntity, seat: SeatId, registry: MinimalCardRegistry) => boolean;
  readonly execute: (state: GameState, self: CardEntity, seat: SeatId, registry: MinimalCardRegistry) => readonly ScriptStep[];
}

export interface CardPromptResolutionContext {
  readonly state: GameState;
  readonly registry: MinimalCardRegistry;
  readonly self: CardEntity;
  readonly seat: SeatId;
  readonly selectedEntityId?: EntityId;
  readonly selectedSeat?: SeatId;
  readonly choiceId: string;
  readonly payload: Readonly<Record<string, JsonValue>>;
}

export interface ShadowResolutionContext {
  readonly state: GameState;
  readonly registry: MinimalCardRegistry;
  readonly shadowCard: CardEntity;
  readonly attackingEnemy: CardEntity;
  readonly defendingSeat: SeatId;
  readonly defenderId: EntityId | null;
}

export interface CardDefinition extends PrintedCardStats {
  readonly code: CardCode;
  readonly numericId?: number;
  readonly pack?: string;
  readonly title: string;
  readonly type: CardType;
  readonly category?: CardCategory;
  readonly unique?: boolean;
  readonly copies?: number;
  readonly dynamicAttackX?: boolean;
  readonly dynamicDefenseX?: boolean;
  readonly dynamicThreatX?: boolean;
  readonly dynamicCostX?: boolean;
  readonly effectSummary?: string;
  readonly traits?: readonly string[];
  readonly keywords?: readonly Keyword[];
  readonly keywordValues?: Readonly<Record<string, number>>;
  readonly maxOptionalEngagements?: number;
  readonly canAttachTo?: (state: GameState, self: CardEntity, target: EffectiveCard) => boolean;
  readonly attachesToThreatDial?: boolean;
  readonly layers?: readonly ContinuousLayerRule[];
  readonly replacements?: readonly ReplacementRule[];
  readonly triggers?: readonly CardTriggerRule[];
  readonly actions?: readonly CardActionRule[];
  readonly onPlay?: (state: GameState, self: CardEntity, seat: SeatId, registry: MinimalCardRegistry) => readonly ScriptStep[];
  readonly travelCost?: (state: GameState, self: CardEntity, firstPlayer: SeatId, registry: MinimalCardRegistry) => readonly ScriptStep[];
  readonly whenRevealed?: (state: GameState, self: CardEntity, seat: SeatId, registry: MinimalCardRegistry) => readonly ScriptStep[];
  readonly shadowEffect?: (ctx: ShadowResolutionContext) => readonly ScriptStep[];
  readonly promptHandlers?: Readonly<Record<string, (ctx: CardPromptResolutionContext) => readonly ScriptStep[]>>;
  /** Constant state check evaluated even when card leaves play UNLESS printed text was blanked prior to move. */
  readonly onMovedFromPlayCheck?: (
    state: GameState,
    self: CardEntity,
    wasTextBlanked: boolean,
    toZone: ZoneId
  ) => readonly AtomicIntent[];
}

export interface ScenarioStepInjection {
  readonly position: 'BEFORE' | 'AFTER';
  readonly anchorOp: FrameworkStepOp;
  readonly step: PhaseStepItem;
}

export interface ScenarioDefinition {
  readonly code: string;
  readonly title: string;
  readonly usesSailingCompass?: boolean;
  readonly initialHeading?: CompassHeading;
  readonly usesCavesDeck?: boolean;
  readonly stepInjections?: readonly ScenarioStepInjection[];
  readonly customHooks?: Readonly<Record<string, (state: GameState) => readonly ContinuationStep[]>>;
}
