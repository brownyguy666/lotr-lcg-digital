'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { loadEngineV2, readBundleHtml } = require('../harness.cjs');
const EngineV2 = loadEngineV2();
const {
  PLAYER_CARD_TYPES,
  ENCOUNTER_CARD_TYPES,
  CardRegistry,
  defineCard,
  Effects,
  createGameState,
  cloneGameState,
  spawnEntity,
  redactStateForViewer,
  REDACTED_CARD_CODE,
  createEpicCoordinator,
  isEpicBarrierReady,
  transferEntityAcrossTables,
  releaseEpicRoundBarrier,
  getEffectiveCard,
  isEngagedWith,
  getEngagedEnemiesOfSeat,
  enqueueIntents,
  drainPipeline,
  submitPromptDecision,
  advanceGame,
  dryRunCanPlayCard,
  replayGameFromDecisions,
  EXEMPLAR_CARDS,
  TheOneRingCard,
  SwordThainCard,
  WatcherInTheWaterCard,
  ATestOfWillCard,
  FavorOfTheValarCard,
  FaramirCoreAllyCard,
  DelayTheEnemySideQuest,
  DreamChaserSailingScenario,
} = EngineV2;

function buildTestRegistry() {
  const reg = new CardRegistry();
  reg.registerCards(EXEMPLAR_CARDS);
  reg.registerCards([
    defineCard({
      code: 'MEC109-FRODO',
      title: 'Frodo Baggins',
      type: 'Hero',
      sphere: 'Fellowship',
      unique: true,
      threatCost: 7,
      willpower: 2,
      attack: 1,
      defense: 2,
      hitPoints: 2,
      traits: ['Hobbit', 'Ring-bearer'],
    }),
    defineCard({
      code: 'MEC101-ARAGORN',
      title: 'Aragorn',
      type: 'Hero',
      sphere: 'Leadership',
      unique: true,
      threatCost: 12,
      willpower: 2,
      attack: 3,
      defense: 2,
      hitPoints: 5,
      traits: ['Dúnedain', 'Noble', 'Ranger'],
    }),
    defineCard({
      code: 'MEC101-EOWYN',
      title: 'Éowyn',
      type: 'Hero',
      sphere: 'Spirit',
      unique: true,
      threatCost: 9,
      willpower: 4,
      attack: 1,
      defense: 1,
      hitPoints: 3,
      traits: ['Noble', 'Rohan'],
    }),
    defineCard({
      code: 'MEC107-INGOLD',
      title: 'Ingold',
      type: 'Ally',
      sphere: 'Leadership',
      unique: true,
      resourceCost: 3,
      willpower: 3,
      attack: 1,
      defense: 1,
      hitPoints: 3,
      traits: ['Gondor', 'Warrior'],
    }),
    defineCard({
      code: 'MEC101-STEWARD',
      title: 'Steward of Gondor',
      type: 'Attachment',
      sphere: 'Leadership',
      unique: true,
      resourceCost: 2,
      traits: ['Gondor', 'Title'],
      // Hero-only attachment!
      canAttachTo: (_state, _self, target) => target.effectiveType === 'Hero',
    }),
    defineCard({
      code: 'MEC101-QUEST-1',
      title: 'Flies and Spiders',
      type: 'Quest',
      questPoints: 8,
    }),
    defineCard({
      code: 'TEST-SURGE-DOOMED-PERIL-TREACHERY',
      title: 'Shadow of Angmar',
      type: 'Treachery',
      category: 'encounter',
      keywords: ['Peril', 'Doomed', 'Surge'],
      keywordValues: { Doomed: 2 },
      whenRevealed: (_state, _self, seat) => [
        // Heavy penalty if not canceled: +10 threat!
        Effects.changeThreat(seat, 10, 'encounter'),
      ],
    }),
    defineCard({
      code: 'TEST-SAIL-SUCCESS',
      title: 'Favorable Wind',
      type: 'Location',
      category: 'encounter',
      threat: 1,
      questPoints: 2,
      sailingSuccess: true,
    }),
    defineCard({
      code: 'TEST-SAIL-FAIL',
      title: 'Stormy Squall',
      type: 'Enemy',
      category: 'encounter',
      engagementCost: 35,
      threat: 2,
      attack: 3,
      defense: 1,
      hitPoints: 4,
      sailingSuccess: false,
    }),
    defineCard({
      code: 'MEC108-TIME-QUEST',
      title: 'Lost in the Weather Hills',
      type: 'Encounter Side Quest',
      category: 'encounter',
      questPoints: 6,
      timeX: 2,
      keywords: ['Time'],
      triggers: [
        {
          id: 'time-expired-penalty',
          kind: 'Forced',
          timing: 'ON_TIME_DEPLETED',
          condition: () => true,
          resolve: ({ state }) =>
            state.seatOrder.map((sid) => Effects.changeThreat(sid, 4, 'encounter')),
        },
      ],
    }),
    defineCard({
      code: 'MEC113-EYE-OF-SAURON',
      title: 'The Eye of Sauron',
      type: 'Objective',
      category: 'encounter',
      unique: true,
      traits: ['Eye'],
    }),
  ]);
  return reg;
}

const reg = buildTestRegistry();

// ============================================================================
// 0. Verify All 16 Official Card Types & Zero Global State
// ============================================================================
assert.equal(
  PLAYER_CARD_TYPES.length + ENCOUNTER_CARD_TYPES.length,
  16,
  'Must cover all 16 official LOTR LCG card types (6 player + 10 encounter/campaign)'
);

// ============================================================================
// CASE 1 (MEC109): The Company Divided + The One Ring (Layer 1 Text Blanking vs Instant Defeat)
// ============================================================================
{
  // 1A. Without text blanking: if The One Ring leaves play, players IMMEDIATELY LOSE!
  const sLose = createGameState(
    {
      scenarioCode: 'MEC109-BREAKING',
      seed: 101,
      seats: [
        {
          seatId: 0,
          heroCodes: ['MEC109-FRODO', 'MEC101-ARAGORN'],
          deckCodes: [],
          ringBearerCode: 'MEC109-FRODO',
          oneRingCode: TheOneRingCard.code,
        },
      ],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  const frodo1 = Object.values(sLose.entities).find((e) => e.code === 'MEC109-FRODO');
  assert.ok(frodo1 && frodo1.isRingBearer, 'Frodo is Ring-bearer with The One Ring attached');
  enqueueIntents(sLose, [
    Effects.moveEntity(frodo1.entityId, { scope: 'shared', zone: 'RemovedFromGame' }, 'encounter'),
  ]);
  drainPipeline(sLose, reg);
  assert.deepEqual(
    sLose.outcome,
    { result: 'LOSS', reason: 'The One Ring left play!' },
    'Removing Frodo + unblanked One Ring triggers instant game defeat'
  );

  // 1B. With *The Company Divided* Layer 1 temporary text blanking: Frodo & The One Ring are removed WITHOUT defeat!
  const sSurvive = createGameState(
    {
      scenarioCode: 'MEC109-COMPANY-DIVIDED',
      seed: 101,
      seats: [
        {
          seatId: 0,
          heroCodes: ['MEC109-FRODO', 'MEC101-ARAGORN'],
          deckCodes: [],
          ringBearerCode: 'MEC109-FRODO',
          oneRingCode: TheOneRingCard.code,
        },
      ],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  const frodo2 = Object.values(sSurvive.entities).find((e) => e.code === 'MEC109-FRODO');
  const ring2 = Object.values(sSurvive.entities).find((e) => e.code === TheOneRingCard.code);
  assert.ok(frodo2 && ring2);

  const blankedMoveIntents = Effects.withTemporaryTextBlanking(
    sSurvive,
    [ring2.entityId],
    [Effects.moveEntity(frodo2.entityId, { scope: 'shared', zone: 'RemovedFromGame' }, 'encounter')]
  );
  enqueueIntents(sSurvive, blankedMoveIntents);
  drainPipeline(sSurvive, reg);

  assert.equal(sSurvive.outcome, null, 'Layer 1 Text Blanking prevented The One Ring defeat trigger!');
  assert.ok(
    sSurvive.sharedZones.RemovedFromGame.includes(frodo2.entityId) &&
      sSurvive.sharedZones.RemovedFromGame.includes(ring2.entityId),
    'Both Frodo and The One Ring moved cleanly to RemovedFromGame'
  );
  assert.equal(
    sSurvive.lastingEffects.length,
    0,
    'Temporary WhileResolving text-blanking effect cleaned up automatically after resolution'
  );
}

// ============================================================================
// CASE 2 (MEC107): Sword-thain (Layer 2 Type Mutation: Unique Ally -> Hero)
// ============================================================================
{
  const state = createGameState(
    {
      scenarioCode: 'MEC107-TEST',
      seed: 202,
      seats: [{ seatId: 0, heroCodes: ['MEC101-ARAGORN'], deckCodes: ['MEC101-STEWARD'] }],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  const aragornId = state.seats[0].zones.PlayArea[0];
  const ingold = spawnEntity(
    state,
    'MEC107-INGOLD',
    { scope: 'seat', seat: 0, zone: 'PlayArea' },
    0,
    reg.getCard('MEC107-INGOLD')
  );
  const steward = spawnEntity(
    state,
    'MEC101-STEWARD',
    { scope: 'seat', seat: 0, zone: 'Hand' },
    0,
    reg.getCard('MEC101-STEWARD')
  );
  state.entities[aragornId].resources = 5;

  // Before Sword-thain: Ingold is an Ally -> Hero-only Steward of Gondor is ILLEGAL in Dry-Run!
  assert.equal(getEffectiveCard(state, reg, ingold.entityId).effectiveType, 'Ally');
  const dryBefore = dryRunCanPlayCard(state, reg, 0, steward.entityId, ingold.entityId);
  assert.equal(dryBefore.legal, false, 'Hero-only attachment cannot attach to Ally Ingold before Sword-thain');

  // Attach Sword-thain to Ingold -> Layer 2 promotes Ingold to Hero!
  const swordThain = spawnEntity(
    state,
    SwordThainCard.code,
    { scope: 'seat', seat: 0, zone: 'Hand' },
    0,
    SwordThainCard
  );
  enqueueIntents(state, [Effects.attach(swordThain.entityId, ingold.entityId)]);
  drainPipeline(state, reg);

  const effIngold = getEffectiveCard(state, reg, ingold.entityId);
  assert.equal(effIngold.printedType, 'Ally', 'Printed type remains Ally');
  assert.equal(effIngold.effectiveType, 'Hero', 'Effective type derived at Layer 2 is Hero!');
  assert.equal(effIngold.gainsResourceInResourcePhase, true);

  // Now Dry-Run allows attaching Hero-only Steward of Gondor to Ingold!
  const dryAfter = dryRunCanPlayCard(state, reg, 0, steward.entityId, ingold.entityId);
  assert.equal(dryAfter.legal, true, 'Hero-only attachment is now legal on Sword-thain Hero Ingold');

  // Even if printed Hero Aragorn dies, Seat 0 is NOT eliminated because Ingold is an effective Hero!
  enqueueIntents(state, [Effects.dealDamage(aragornId, 10, 'encounter')]);
  drainPipeline(state, reg);
  assert.equal(state.seats[0].eliminated, false, 'Sword-thain Hero Ingold keeps Seat 0 alive when Aragorn falls!');

  // Advance 1 Round -> Ingold collects 1 resource during Resource Phase!
  advanceGame(state, reg, { stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(ingold.resources, 1, 'Sword-thain Hero Ingold collected 1 resource during Resource Phase');
}

// ============================================================================
// CASE 3 (MEC109): Watcher in the Water (Virtual Engagement + Immune + Cannot Leave Staging + Indestructible)
// ============================================================================
{
  const state = createGameState(
    {
      scenarioCode: 'MEC109-WATCHER-TEST',
      seed: 303,
      seats: [
        { seatId: 0, heroCodes: ['MEC101-ARAGORN'], deckCodes: [] },
        { seatId: 1, heroCodes: ['MEC101-EOWYN'], deckCodes: [] },
      ],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  const watcher = spawnEntity(
    state,
    WatcherInTheWaterCard.code,
    { scope: 'shared', zone: 'StagingArea' },
    null,
    WatcherInTheWaterCard
  );

  // 1. Remains physically in StagingArea, yet isEngagedWith is TRUE for BOTH Seat 0 and Seat 1!
  assert.deepEqual(watcher.zone, { scope: 'shared', zone: 'StagingArea' });
  assert.equal(isEngagedWith(state, reg, watcher.entityId, 0), true, 'Virtually engaged with Seat 0');
  assert.equal(isEngagedWith(state, reg, watcher.entityId, 1), true, 'Virtually engaged with Seat 1');
  assert.equal(getEngagedEnemiesOfSeat(state, reg, 0).length, 1);
  assert.equal(getEngagedEnemiesOfSeat(state, reg, 1).length, 1);

  // 2. Tier 1 blocks player damage (Immune to player card effects) AND blocks engagement movement (Cannot leave staging)
  enqueueIntents(state, [
    Effects.dealDamage(watcher.entityId, 5, 'player'),
    Effects.engageEnemy(watcher.entityId, 0, 'framework'),
  ]);
  drainPipeline(state, reg);
  assert.equal(watcher.damage, 0, 'Immune to player card effects blocked player damage');
  assert.deepEqual(watcher.zone, { scope: 'shared', zone: 'StagingArea' }, 'Cannot leave staging area blocked engagement move');

  // 3. Even 20 encounter damage cannot destroy Watcher because of Indestructible!
  enqueueIntents(state, [Effects.dealDamage(watcher.entityId, 20, 'encounter')]);
  drainPipeline(state, reg);
  assert.equal(watcher.damage, 20);
  assert.deepEqual(watcher.zone, { scope: 'shared', zone: 'StagingArea' }, 'Indestructible prevented destruction at 0 remaining HP');
}

// ============================================================================
// CASE 4 (MEC111 & MEC108): Step-Queue Sub-Phase Injection (Sailing Test & Heading) + Time X + Battle Side Quest
// ============================================================================
{
  const state = createGameState(
    {
      scenarioCode: DreamChaserSailingScenario.code,
      seed: 404,
      initialHeading: 'OnCourse',
      seats: [{ seatId: 0, heroCodes: ['MEC101-ARAGORN', 'MEC101-EOWYN'], deckCodes: ['MEC101-STEWARD'] }],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  // Put deterministic sailing cards on top of EncounterDeck: 2 sailing-success cards, then 1 normal card for staging
  state.sharedZones.EncounterDeck = [];
  spawnEntity(state, 'TEST-SAIL-SUCCESS', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-SUCCESS'));
  spawnEntity(state, 'TEST-SAIL-SUCCESS', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-SUCCESS'));
  spawnEntity(state, 'TEST-SAIL-FAIL', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-FAIL'));

  // Also put Time X Encounter Side Quest & Battle Player Side Quest into StagingArea!
  const timeSQ = spawnEntity(
    state,
    'MEC108-TIME-QUEST',
    { scope: 'shared', zone: 'StagingArea' },
    null,
    reg.getCard('MEC108-TIME-QUEST')
  );
  const battleSQ = spawnEntity(
    state,
    DelayTheEnemySideQuest.code,
    { scope: 'shared', zone: 'StagingArea' },
    0,
    DelayTheEnemySideQuest
  );
  state.activeQuestTargetId = battleSQ.entityId;

  // Test Battle Quest Mode: committing Aragorn (WP 2, ATK 3) against 0 staging threat places 3 progress (ATK, not WP!)
  const aragornId = state.seats[0].zones.PlayArea[0];
  state.entities[aragornId].committedToQuest = true;
  assert.equal(EngineV2.calculateCommittedQuestTotal(state, reg), 3, 'Battle Side Quest uses Aragorn ATK (3) instead of WP (2)');
  state.entities[aragornId].committedToQuest = false;

  // Run full Round 1 with DreamChaserSailingScenario injected steps:
  // Heading starts OnCourse -> drifts 1 worse to SlightlyOffCourse -> 2 sailors find 2 sailing icons -> shifts back to OnCourse!
  // And at Refresh Phase, Time X ticks from 2 -> 1 (and on Round 2 ticks 1 -> 0 triggering Forced +4 threat!)
  advanceGame(state, reg, { scenario: DreamChaserSailingScenario, stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(state.heading, 'OnCourse', 'Sailing sub-phase shifted heading worse then restored OnCourse via 2 sailing icons');
  assert.equal(timeSQ.timeCounters, 1, 'Time X decremented from 2 to 1 at Refresh Phase');

  // Release Round 1 barrier and run Round 2 so Time X depletes (1 -> 0) and fires Forced +4 threat!
  state.atRoundEndBarrier = false;
  state.round += 1;
  const threatBeforeR2 = state.seats[0].threat;
  // Refill encounter deck for round 2 sailing
  spawnEntity(state, 'TEST-SAIL-FAIL', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-FAIL'));
  spawnEntity(state, 'TEST-SAIL-FAIL', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-FAIL'));
  spawnEntity(state, 'TEST-SAIL-FAIL', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('TEST-SAIL-FAIL'));
  advanceGame(state, reg, { scenario: DreamChaserSailingScenario, stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(timeSQ.timeCounters, 0, 'Time X reached 0 in Round 2');
  assert.ok(state.seats[0].threat >= threatBeforeR2 + 5, 'Depleted Time X automatically fired its Forced +4 threat trigger!');
}

// ============================================================================
// CASE 5 (MEC113): Epic Multiplayer Dual-Table Synchronization (Zero Global State!)
// ============================================================================
{
  const tableBlackGate = createGameState(
    {
      tableId: 'black-gate',
      scenarioCode: 'MEC113-BLACK-GATE',
      seed: 501,
      seats: [{ seatId: 0, heroCodes: ['MEC101-ARAGORN'], deckCodes: [] }],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );
  const tableMountDoom = createGameState(
    {
      tableId: 'mount-doom',
      scenarioCode: 'MEC113-MOUNT-DOOM',
      seed: 502,
      seats: [{ seatId: 0, heroCodes: ['MEC109-FRODO'], deckCodes: [] }],
      questCodes: ['MEC101-QUEST-1'],
    },
    reg
  );

  const eye = spawnEntity(
    tableBlackGate,
    'MEC113-EYE-OF-SAURON',
    { scope: 'shared', zone: 'StagingArea' },
    null,
    reg.getCard('MEC113-EYE-OF-SAURON')
  );
  const epic = createEpicCoordinator('epic-pelennor-finale', [tableBlackGate, tableMountDoom]);

  // Table 1 finishes Round 1 early -> pauses at synchronization barrier while Table 2 is still mid-round!
  advanceGame(tableBlackGate, reg, { stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(tableBlackGate.atRoundEndBarrier, true);
  assert.equal(isEpicBarrierReady(epic), false, 'Barrier NOT ready until Mount Doom table also finishes Round 1');
  assert.equal(releaseEpicRoundBarrier(epic), false);

  // Table 2 finishes Round 1 -> barrier is now ready! Release barrier & transfer The Eye of Sauron across tables!
  advanceGame(tableMountDoom, reg, { stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(isEpicBarrierReady(epic), true, 'Both tables at end-of-round barrier');

  let transferredEyeId = -1;
  const released = releaseEpicRoundBarrier(epic, (ep) => {
    transferredEyeId = transferEntityAcrossTables(
      ep,
      'black-gate',
      'mount-doom',
      eye.entityId,
      { scope: 'shared', zone: 'StagingArea' }
    );
  });

  assert.equal(released, true);
  assert.equal(epic.synchronizedRoundsCompleted, 1);
  assert.equal(tableBlackGate.round, 2);
  assert.equal(tableMountDoom.round, 2);
  assert.equal(tableBlackGate.sharedZones.StagingArea.includes(eye.entityId), false, 'Eye left Black Gate table');
  assert.equal(tableMountDoom.sharedZones.StagingArea.includes(transferredEyeId), true, 'Eye arrived at Mount Doom table');
}

// ============================================================================
// 6. Four-Tier Pipeline Nuances: Peril Lock, A Test of Will vs Surge/Doomed, Favor of the Valar ('instead'),
//    Lasting Effect Persistence (Faramir), State Redaction, & Event-Sourcing Replay
// ============================================================================
{
  const cfg = {
    scenarioCode: 'PIPELINE-AUDIT',
    seed: 777,
    firstPlayer: 0,
    seats: [
      { seatId: 0, heroCodes: ['MEC101-ARAGORN'], deckCodes: [] },
      { seatId: 1, heroCodes: ['MEC101-EOWYN'], deckCodes: [] },
    ],
    questCodes: ['MEC101-QUEST-1'],
  };

  function setupAuditTable(st) {
    // Give both seats resources, and give BOTH Seat 0 (via Spirit sphere grant) & Seat 1 'A Test of Will' in Hand
    const p1Hero = st.seats[0].zones.PlayArea[0];
    const p2Hero = st.seats[1].zones.PlayArea[0];
    st.entities[p1Hero].resources = 2;
    st.entities[p2Hero].resources = 2;
    spawnEntity(st, ATestOfWillCard.code, { scope: 'seat', seat: 1, zone: 'Hand' }, 1, ATestOfWillCard);

    // Put Peril + Doomed 2 + Surge treachery on top of EncounterDeck, followed by a benign location
    st.sharedZones.EncounterDeck = [];
    spawnEntity(
      st,
      'TEST-SURGE-DOOMED-PERIL-TREACHERY',
      { scope: 'shared', zone: 'EncounterDeck' },
      null,
      reg.getCard('TEST-SURGE-DOOMED-PERIL-TREACHERY')
    );
    spawnEntity(
      st,
      'TEST-SAIL-SUCCESS',
      { scope: 'shared', zone: 'EncounterDeck' },
      null,
      reg.getCard('TEST-SAIL-SUCCESS')
    );
  }

  const s1 = createGameState(cfg, reg);
  setupAuditTable(s1);

  // 6A. Reveal Peril treachery FOR SEAT 0 -> Seat 1 has Spirit + A Test of Will, BUT Peril locks out Seat 1!
  enqueueIntents(s1, [{ type: 'REVEAL_ENCOUNTER', seat: 0, origin: 'framework' }]);
  const pPerilBlock = drainPipeline(s1, reg);
  assert.equal(pPerilBlock, null, 'Peril prevented Seat 1 from using A Test of Will during Seat 0 reveal!');
  assert.equal(s1.seats[0].threat, 12 + 2 + 10, 'Seat 0 took Doomed 2 AND uncanceled +10 When Revealed');
  assert.equal(s1.sharedZones.StagingArea.length, 1, 'Surge still revealed follow-up location');

  // 6B. Reveal Peril treachery FOR SEAT 1 -> Seat 1 IS allowed under Peril to cancel with A Test of Will!
  //     Verify When Revealed (+10 threat) is CANCELED, while Doomed 2 AND Surge STILL RESOLVE!
  const s2 = createGameState(cfg, reg);
  setupAuditTable(s2);
  enqueueIntents(s2, [{ type: 'REVEAL_ENCOUNTER', seat: 1, origin: 'framework' }]);
  const cancelPrompt = drainPipeline(s2, reg);
  assert.ok(cancelPrompt && cancelPrompt.kind === 'CANCEL_INTERRUPT', 'Seat 1 offered A Test of Will cancel interrupt');
  assert.equal(cancelPrompt.seatId, 1);
  assert.equal(cancelPrompt.perilLocked, true);

  // Verify State Redaction while prompt is pending: Spectator & Seat 0 cannot see Seat 1's hand cards!
  const redactedForSpec = redactStateForViewer(s2, { role: 'spectator' });
  const specHandCardId = redactedForSpec.seats[1].zones.Hand[0];
  assert.equal(redactedForSpec.entities[specHandCardId].code, REDACTED_CARD_CODE, 'Spectator cannot see Seat 1 hand');

  const decision = {
    promptId: cancelPrompt.promptId,
    seatId: 1,
    optionId: 'resp-0', // Trigger A Test of Will!
  };
  submitPromptDecision(s2, reg, decision);

  assert.equal(
    s2.seats[1].threat,
    9 + 2,
    'A Test of Will canceled +10 When Revealed threat, while Doomed 2 still added +2 (9 -> 11)!'
  );
  assert.equal(
    s2.sharedZones.StagingArea.length,
    1,
    'Surge keyword STILL resolved even though When Revealed was canceled!'
  );

  // 6C. Favor of the Valar ('instead' Replacement at Tier 2): saves Seat 0 from 50 threat -> resets to 45!
  const favor = spawnEntity(
    s2,
    FavorOfTheValarCard.code,
    { scope: 'seat', seat: 0, zone: 'ThreatDial' },
    0,
    FavorOfTheValarCard
  );
  enqueueIntents(s2, [Effects.changeThreat(0, 40, 'encounter')]);
  drainPipeline(s2, reg);
  assert.equal(s2.seats[0].eliminated, false, 'Favor of the Valar prevented threat elimination via Tier 2 replacement');
  assert.equal(s2.seats[0].threat, 45, 'Seat 0 threat reset to 45');
  assert.ok(s2.seats[0].zones.PlayerDiscard.includes(favor.entityId), 'Favor of the Valar moved to discard');

  // 6D. Lasting Effect Persistence: Faramir gives +1 WP until end of phase, then Faramir leaves play -> bonus STAYS!
  const faramir = spawnEntity(
    s2,
    FaramirCoreAllyCard.code,
    { scope: 'seat', seat: 0, zone: 'PlayArea' },
    0,
    FaramirCoreAllyCard
  );
  const aragornId = s2.seats[0].zones.PlayArea[0];
  assert.equal(getEffectiveCard(s2, reg, aragornId).willpower, 2);
  s2.continuationStack.push({
    kind: 'ACTION_WINDOW_LOOP',
    windowId: 'QUEST_TEST',
    nextSeat: 0,
    consecutivePasses: 0,
  });
  const actPrompt = drainPipeline(s2, reg);
  assert.ok(actPrompt && actPrompt.kind === 'ACTION_WINDOW');
  submitPromptDecision(s2, reg, {
    promptId: actPrompt.promptId,
    seatId: 0,
    optionId: `act-${faramir.entityId}-boost-seat-willpower`,
  });
  // Pass remaining action window
  if (s2.pendingPrompt) {
    submitPromptDecision(s2, reg, {
      promptId: s2.pendingPrompt.promptId,
      seatId: s2.pendingPrompt.seatId,
      optionId: 'pass',
    });
  }
  assert.equal(getEffectiveCard(s2, reg, aragornId).willpower, 3, 'Aragorn boosted to 3 WP by Faramir');

  // Destroy Faramir -> Aragorn STILL has 3 WP until phase ends!
  enqueueIntents(s2, [Effects.dealDamage(faramir.entityId, 5, 'encounter')]);
  drainPipeline(s2, reg);
  assert.ok(s2.seats[0].zones.PlayerDiscard.includes(faramir.entityId), 'Faramir left play');
  assert.equal(
    getEffectiveCard(s2, reg, aragornId).willpower,
    3,
    'Lasting modifier (+1 WP) persisted even after Faramir left play!'
  );

  // 6E. Deterministic Event-Sourcing Replay (seed + actionLog reproduces identical state)
  const sOrig = createGameState(cfg, reg);
  setupAuditTable(sOrig);
  enqueueIntents(sOrig, [{ type: 'REVEAL_ENCOUNTER', seat: 1, origin: 'framework' }]);
  const pOrig = drainPipeline(sOrig, reg);
  submitPromptDecision(sOrig, reg, { promptId: pOrig.promptId, seatId: 1, optionId: 'resp-0' });

  const sReplay = createGameState(cfg, reg);
  setupAuditTable(sReplay);
  enqueueIntents(sReplay, [{ type: 'REVEAL_ENCOUNTER', seat: 1, origin: 'framework' }]);
  drainPipeline(sReplay, reg);
  for (const dec of sOrig.actionLog) {
    submitPromptDecision(sReplay, reg, dec);
  }
  assert.deepEqual(sReplay, sOrig, 'Deterministic Event-Sourcing replay produced byte-for-byte identical GameState!');
}

// ============================================================================
// 7. Verify Browser Bundle (`dist/LOTR-v1.0.html`) Exposes `EngineV2` Cleanly
// ============================================================================
{
  const html = readBundleHtml('1.0');
  assert.ok(html.includes('globalThis.EngineV2=EngineV2'), 'Offline HTML bundle embeds compiled TypeScript EngineV2');
}

console.log(
  'Lulus · Engine V2 TypeScript (strict: true) — 16 Tipe Kartu, 5-Layer Calculator, 4-Tier Pipeline, 5 Studi Kasus Ekstrem (One Ring Blanking, Sword-thain, Watcher Virtual Engagement, Sailing/Time X Step Queue, Dual-Table Epic Sync), Privacy Redaction, Dry-Run, & Event-Sourcing Replay!'
);
