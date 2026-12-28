// Engine V2 — Production Reference Exemplars via Declarative TypeScript DSL
// Demonstrates the 5 Architecture Stress-Tests & Core Patterns across MEC101–MEC115.

import { defineCard, defineScenario, Effects } from './dsl';

/** 1. MEC109 — The One Ring (Constant instant-defeat check that respects Layer 1 Text Blanking!) */
export const TheOneRingCard = defineCard({
  code: 'MEC109-ONE-RING',
  title: 'The One Ring',
  type: 'Attachment',
  sphere: 'Neutral',
  resourceCost: 0,
  unique: true,
  traits: ['Artifact', 'Item', 'Ring'],
  keywords: ['Immune' as never].filter(() => false),
  layers: [
    {
      layer: 'FLOOR_CAP_CANNOT',
      apply: () => ({
        addRestrictions: ['IMMUNE_TO_PLAYER_CARD_EFFECTS', 'CANNOT_BE_DESTROYED'],
      }),
    },
  ],
  onMovedFromPlayCheck: (_state, _self, wasTextBlanked) => {
    // Golden Rule + Case #1 (*The Company Divided*): if text was blanked at Lapis 1 while resolving, do NOT lose!
    if (wasTextBlanked) return [];
    return [{ type: 'DEFEAT_ALL', reason: 'The One Ring left play!', origin: 'framework' }];
  },
});

/** 2. MEC107 — Sword-thain (Layer 2 Type Mutation: Unique Ally -> Hero + collects resources!) */
export const SwordThainCard = defineCard({
  code: 'MEC107-072',
  title: 'Sword-thain',
  type: 'Attachment',
  sphere: 'Neutral',
  resourceCost: 4,
  unique: true,
  traits: ['Title'],
  canAttachTo: (_state, _self, target) =>
    target.effectiveType === 'Ally' && target.isUnique,
  layers: [
    {
      layer: 'TYPE_SPHERE_CONTROL',
      whileAttached: true,
      apply: () => ({
        setCardType: 'Hero',
        gainsResourceInResourcePhase: true,
      }),
    },
  ],
});

/** 3. MEC109 — Watcher in the Water (Indestructible, Immune, Cannot Leave Staging, Virtual Engagement!) */
export const WatcherInTheWaterCard = defineCard({
  code: 'MEC109-WATCHER',
  title: 'Watcher in the Water',
  type: 'Enemy',
  category: 'encounter',
  unique: true,
  engagementCost: 50,
  threat: 4,
  attack: 5,
  defense: 4,
  hitPoints: 12,
  traits: ['Creature', 'Tentacle'],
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
        addRestrictions: [
          'IMMUNE_TO_PLAYER_CARD_EFFECTS',
          'CANNOT_LEAVE_STAGING_AREA',
          'CANNOT_BE_DESTROYED',
        ],
      }),
    },
  ],
});

/** 4. MEC101 — A Test of Will (Tier 2 Cancel Interrupt on When Revealed; Surge/Doomed still resolve!) */
export const ATestOfWillCard = defineCard({
  code: 'MEC101-050',
  title: 'A Test of Will',
  type: 'Event',
  sphere: 'Spirit',
  resourceCost: 1,
  triggers: [
    {
      id: 'cancel-when-revealed',
      kind: 'Response',
      timing: 'WHEN_REVEALED_EFFECT_WOULD_RESOLVE',
      activeZones: ['Hand'],
      resourceCost: 1,
      discardSelfFromHand: true,
      condition: ({ event }) =>
        event.type === 'WHEN_REVEALED_EFFECT' && !event.uncancelable,
      resolve: () => [],
    },
  ],
});

/** 5. MEC107 — Favor of the Valar (Tier 2 Replacement 'instead' on Threat Dial saving from 50 threat!) */
export const FavorOfTheValarCard = defineCard({
  code: 'MEC107-071',
  title: 'Favor of the Valar',
  type: 'Attachment',
  sphere: 'Neutral',
  resourceCost: 3,
  traits: ['Condition'],
  attachesToThreatDial: true,
  replacements: [
    {
      id: 'prevent-threat-elimination',
      matches: ({ self, intent }) =>
        self.zone.scope === 'seat' &&
        self.zone.zone === 'ThreatDial' &&
        intent.type === 'ELIMINATE_SEAT' &&
        intent.seat === self.zone.seat,
      replace: ({ state, self }) => {
        const seatId = self.zone.scope === 'seat' ? self.zone.seat : 0;
        const currentThreat = state.seats[seatId]?.threat ?? 50;
        return [
          Effects.changeThreat(seatId, 45 - currentThreat, 'player'),
          Effects.moveEntity(
            self.entityId,
            { scope: 'seat', seat: self.owner ?? seatId, zone: 'PlayerDiscard' },
            'player'
          ),
        ];
      },
    },
  ],
});

/** 6. MEC101 — Faramir Ally (Lasting Modifier 'Until end of phase' that survives even if Faramir leaves play!) */
export const FaramirCoreAllyCard = defineCard({
  code: 'MEC101-014',
  title: 'Faramir',
  type: 'Ally',
  sphere: 'Leadership',
  resourceCost: 4,
  unique: true,
  willpower: 2,
  attack: 1,
  defense: 2,
  hitPoints: 3,
  traits: ['Gondor', 'Noble', 'Ranger'],
  actions: [
    {
      id: 'boost-seat-willpower',
      label: 'Lelahkan Faramir untuk memberi +1 Willpower ke semua karakter Pemain 1 sampai akhir fase',
      condition: (_state, self) => !self.exhausted,
      execute: (state, self, seat) => {
        const chars = state.seats[seat]?.zones.PlayArea ?? [];
        return [
          Effects.exhaust(self.entityId, 'player'),
          Effects.lastingEffect(
            'Faramir +1 Willpower',
            'EndOfPhase',
            { willpowerDelta: 1 },
            { entityIds: [...chars] },
            self.entityId
          ),
        ];
      },
    },
  ],
});

/** 7. MEC107 — Delay the Enemy (Player Side Quest with 'Battle' keyword: questing uses Attack!) */
export const DelayTheEnemySideQuest = defineCard({
  code: 'MEC107-039',
  title: 'Delay the Enemy',
  type: 'Player Side Quest',
  sphere: 'Tactics',
  resourceCost: 1,
  questPoints: 6,
  victoryPoints: 1,
  keywords: ['Battle', 'Victory'],
});

/** 8. MEC111 — Dream-chaser Sailing Sub-Phase Scenario Exemplar */
export const DreamChaserSailingScenario = defineScenario({
  code: 'MEC111-SAILING-DEMO',
  title: 'Voyage Across Belegaer',
  usesSailingCompass: true,
  initialHeading: 'OnCourse',
  stepInjections: [
    {
      position: 'BEFORE',
      anchorOp: 'QUEST_COMMIT_CHARACTERS',
      step: {
        stepId: 'sailing-drift-and-test',
        phase: 'Quest',
        kind: 'CUSTOM_HOOK',
        hookId: 'RUN_SAILING_SUBPHASE',
        label: 'Sailing Test & Heading Shift',
      },
    },
    {
      position: 'BEFORE',
      anchorOp: 'QUEST_COMMIT_CHARACTERS',
      step: {
        stepId: 'sailing-post-action-window',
        phase: 'Quest',
        kind: 'ACTION_WINDOW',
        windowId: 'QUEST_AFTER_SAILING_TEST',
      },
    },
  ],
  customHooks: {
    RUN_SAILING_SUBPHASE: (state) => {
      const fpChars = (state.seats[state.firstPlayer]?.zones.PlayArea ?? []).filter(
        (eid) => !state.entities[eid]?.exhausted
      );
      const sailors = fpChars.slice(0, 2);
      return [
        // Natural chronological order: 1) Heading drifts 1 step worse, 2) Sailors perform Sailing Test!
        {
          kind: 'INTENT',
          intent: {
            type: 'SHIFT_HEADING',
            direction: 'WORSE',
            steps: 1,
            origin: 'framework',
          },
        },
        {
          kind: 'INTENT',
          intent: {
            type: 'PERFORM_SAILING_TEST',
            committedCharacterIds: sailors,
            origin: 'framework',
          },
        },
      ];
    },
  },
});

export const EXEMPLAR_CARDS = [
  TheOneRingCard,
  SwordThainCard,
  WatcherInTheWaterCard,
  ATestOfWillCard,
  FavorOfTheValarCard,
  FaramirCoreAllyCard,
  DelayTheEnemySideQuest,
] as const;
