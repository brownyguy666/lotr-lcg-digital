'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { REPO_ROOT, loadDataset, loadEngineV2 } = require('../harness.cjs');
const data = loadDataset();
const EngineV2 = loadEngineV2();

const {
  createFullCatalogRegistry,
  defineCard,
  Effects,
  createGameState,
  spawnEntity,
  getEffectiveCard,
  enqueueIntents,
  drainPipeline,
  submitPromptDecision,
  advanceGame,
  WatcherInTheWaterCard,
} = EngineV2;

const catalog = createFullCatalogRegistry(data);
const reg = catalog.registry;

// ============================================================================
// 1. AUDIT #1: Serialization / Clone Safety on Cancel Interrupt (`A Test of Will` #64)
//    Must cancel `When Revealed` even after `JSON.parse(JSON.stringify(state))` mid-prompt!
// ============================================================================
{
  reg.registerCard(
    defineCard({
      code: 'AUDIT-TREACHERY-NUKE',
      title: 'Witch-king’s Curse',
      type: 'Treachery',
      category: 'encounter',
      keywords: ['Doomed'],
      keywordValues: { Doomed: 1 },
      whenRevealed: (_st, _self, seat) => [Effects.changeThreat(seat, 15, 'encounter')],
    })
  );

  const eowynCode = catalog.codeByIndex.get(6); // Éowyn (Spirit, threat 9)
  const testOfWillCode = catalog.codeByIndex.get(64); // A Test of Will (#64)
  const questCode = catalog.codeByIndex.get(118);

  let state = createGameState(
    {
      scenarioCode: 'AUDIT-1',
      seed: 1001,
      seats: [{ seatId: 0, heroCodes: [eowynCode], deckCodes: [] }],
      questCodes: [questCode],
      encounterDeckCodes: ['AUDIT-TREACHERY-NUKE'],
    },
    reg
  );
  const eowynId = state.seats[0].zones.PlayArea[0];
  state.entities[eowynId].resources = 1;
  spawnEntity(state, testOfWillCode, { scope: 'seat', seat: 0, zone: 'Hand' }, 0, reg.getCard(testOfWillCode));

  enqueueIntents(state, [{ type: 'REVEAL_ENCOUNTER', seat: 0, origin: 'framework' }]);
  const prompt = drainPipeline(state, reg);
  assert.ok(prompt && prompt.kind === 'CANCEL_INTERRUPT', 'A Test of Will offered mid-reveal');

  // CRITICAL: Round-trip through JSON.stringify -> JSON.parse while prompt is pending!
  // This severs ALL shared JS object references between `OFFER_RESPONSES` and `INTENT`!
  state = JSON.parse(JSON.stringify(state));

  submitPromptDecision(state, reg, {
    promptId: state.pendingPrompt.promptId,
    seatId: 0,
    optionId: 'resp-0', // Activate A Test of Will!
  });

  // Threat started at 9 -> Doomed 1 adds +1 (= 10), while +15 When Revealed MUST BE CANCELED!
  assert.equal(
    state.seats[0].threat,
    10,
    'Deserialized GameState still canceled +15 When Revealed via explicit eventUid (threat is 10, not 25)!'
  );
  assert.equal(
    state.eventHistory.some((e) => e.status === 'CANCELED'),
    true,
    'Event history recorded CANCELED status after JSON round-trip'
  );
}

// ============================================================================
// 2. AUDIT #2: Serializable Interactive Mid-Effect Target & Choice Prompts
//    (`Glorfindel #10` Target Selection + Tier-1 Immune filter, `Beravor #11` Seat Choice)
// ============================================================================
{
  reg.registerCard(
    defineCard({
      code: 'AUDIT-IMMUNE-ALLY',
      title: 'Unhealable Specter',
      type: 'Ally',
      sphere: 'Neutral',
      resourceCost: 1,
      willpower: 1,
      attack: 1,
      defense: 1,
      hitPoints: 4,
      layers: [
        {
          layer: 'FLOOR_CAP_CANNOT',
          apply: () => ({ addRestrictions: ['IMMUNE_TO_PLAYER_CARD_EFFECTS'] }),
        },
      ],
    })
  );

  const glorfindelCode = catalog.codeByIndex.get(10); // Glorfindel (#10)
  const beravorCode = catalog.codeByIndex.get(11);    // Beravor (#11)
  const gimliCode = catalog.codeByIndex.get(3);       // Gimli (#3)
  const questCode = catalog.codeByIndex.get(118);

  let state = createGameState(
    {
      scenarioCode: 'AUDIT-2',
      seed: 1002,
      seats: [
        { seatId: 0, heroCodes: [glorfindelCode, beravorCode], deckCodes: [gimliCode, gimliCode] },
        { seatId: 1, heroCodes: [gimliCode], deckCodes: [glorfindelCode, beravorCode, gimliCode] },
      ],
      questCodes: [questCode],
    },
    reg
  );

  const glorfindelId = state.seats[0].zones.PlayArea[0];
  const beravorId = state.seats[0].zones.PlayArea[1];
  const gimliP2Id = state.seats[1].zones.PlayArea[0];
  const immuneAlly = spawnEntity(
    state,
    'AUDIT-IMMUNE-ALLY',
    { scope: 'seat', seat: 0, zone: 'PlayArea' },
    0,
    reg.getCard('AUDIT-IMMUNE-ALLY')
  );

  // Wound Glorfindel (1 dmg), Gimli on Seat 1 (2 dmg), AND Immune Ally (2 dmg)
  state.entities[glorfindelId].resources = 1;
  state.entities[glorfindelId].damage = 1;
  state.entities[gimliP2Id].damage = 2;
  immuneAlly.damage = 2;

  // Open an Action Window -> trigger Glorfindel's heal action
  state.continuationStack.push({
    kind: 'ACTION_WINDOW_LOOP',
    windowId: 'AUDIT_ACTION',
    nextSeat: 0,
    consecutivePasses: 0,
  });
  let p = drainPipeline(state, reg);
  assert.equal(p.kind, 'ACTION_WINDOW');
  const glorOpt = p.legalOptions.find((o) => o.optionId.includes('glorfindel-heal'));
  assert.ok(glorOpt, 'Glorfindel heal action available');

  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: glorOpt.optionId,
  });
  assert.ok(p && p.kind === 'TARGET', 'Glorfindel yielded an interactive TARGET selection prompt');
  assert.equal(
    p.legalOptions.some((o) => o.entityId === immuneAlly.entityId),
    false,
    'Immune character was automatically filtered out of Glorfindel target options by Tier 1!'
  );
  assert.equal(p.legalOptions.length, 2, 'Both Glorfindel and Seat 2 Gimli are selectable');

  // Round-trip through JSON mid-prompt, then choose Seat 2's Gimli (NOT the first wounded character!)
  state = JSON.parse(JSON.stringify(state));
  const gimliTargetOpt = state.pendingPrompt.legalOptions.find((o) => o.entityId === gimliP2Id);
  p = submitPromptDecision(state, reg, {
    promptId: state.pendingPrompt.promptId,
    seatId: 0,
    optionId: gimliTargetOpt.optionId,
  });
  assert.equal(state.entities[glorfindelId].damage, 1, 'Glorfindel was NOT auto-healed');
  assert.equal(state.entities[gimliP2Id].damage, 1, 'Chosen target Gimli on Seat 2 healed from 2 -> 1!');

  // Now Seat 1 has no actions (auto-passes back to Seat 0) -> trigger Beravor (#11) to make Seat 1 draw 2 cards!
  assert.ok(p && p.kind === 'ACTION_WINDOW' && p.seatId === 0);
  const beravorOpt = p.legalOptions.find((o) => o.optionId.includes('beravor-draw-2'));
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: beravorOpt.optionId,
  });
  assert.ok(p && p.kind === 'CHOICE', 'Beravor yielded an interactive seat CHOICE prompt');
  state = JSON.parse(JSON.stringify(state));
  const chooseP2 = state.pendingPrompt.legalOptions.find((o) => o.choiceId === 'seat-1' || o.optionId === 'seat-1');
  submitPromptDecision(state, reg, {
    promptId: state.pendingPrompt.promptId,
    seatId: 0,
    optionId: chooseP2.optionId,
  });
  assert.equal(state.seats[1].zones.Hand.length, 2, 'Beravor drew 2 cards for chosen Player 2!');
}

// ============================================================================
// 3. AUDIT #3: Zero Global Map / Zero Hardcoded Card IDs (`ctx.l2` + Virtual Engagement Scaling)
// ============================================================================
{
  // Static code audit on `src/cards/`
  const helpersSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'cards', 'helpers.ts'), 'utf8');
  const m103Src = fs.readFileSync(path.join(REPO_ROOT, 'src', 'cards', 'mec103_106.ts'), 'utf8');
  const m107Src = fs.readFileSync(path.join(REPO_ROOT, 'src', 'cards', 'mec107.ts'), 'utf8');
  const stripComments = (s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(stripComments(helpersSrc).includes('new Map'), false, 'helpers.ts must have ZERO module-level Map');
  assert.equal(stripComments(m103Src).includes('373'), false, 'mec103_106.ts must have ZERO hardcoded Sword-thain ID 373');
  assert.equal(stripComments(m107Src).includes('hasAttachedCardIndex'), false, 'mec107.ts must have ZERO hardcoded attachment ID checks');

  // Dynamic proof: a brand-new custom attachment (unseen ID!) promoting an Ally to Hero + granting Dwarf & Gondor at Layer 2
  reg.registerCards([
    WatcherInTheWaterCard,
    defineCard({
      code: 'CUSTOM-ROYAL-DECREE',
      title: 'Royal Decree of Gondor & Erebor',
      type: 'Attachment',
      sphere: 'Neutral',
      resourceCost: 0,
      layers: [
        {
          layer: 'TYPE_SPHERE_CONTROL',
          whileAttached: true,
          apply: () => ({
            setCardType: 'Hero',
            addTraits: ['Gondor', 'Dwarf'],
          }),
        },
      ],
    }),
  ]);

  const dainCode = catalog.codeByIndex.get(190);       // Dáin Ironfoot (+1 WP/+1 ATK to Dwarves)
  const amarthiulCode = catalog.codeByIndex.get(302);  // Amarthiúl (+Tactics with >=1 engaged)
  const halbaradCode = catalog.codeByIndex.get(303);   // Halbarad (doesNotExhaustToQuest with >=1 engaged)
  const aragornTacCode = catalog.codeByIndex.get(304); // Aragorn Tactics (-1 DEF to engaged enemies)
  const guthlafCode = catalog.codeByIndex.get(279);    // Guthlaf (Sentinel if Gondor Hero in play)
  const ingoldCode = catalog.codeByIndex.get(312);     // Ingold (+1 WP per Hero with resource)
  const bowmanCode = catalog.codeByIndex.get(329);     // Fornost Bowman (+1 ATK per engaged enemy)
  const questCode = catalog.codeByIndex.get(118);

  const state = createGameState(
    {
      scenarioCode: 'AUDIT-3',
      seed: 1003,
      seats: [
        {
          seatId: 0,
          heroCodes: [dainCode, amarthiulCode, halbaradCode, aragornTacCode],
          deckCodes: [],
        },
      ],
      questCodes: [questCode],
    },
    reg
  );

  const guthlaf = spawnEntity(state, guthlafCode, { scope: 'seat', seat: 0, zone: 'PlayArea' }, 0, reg.getCard(guthlafCode));
  const ingold = spawnEntity(state, ingoldCode, { scope: 'seat', seat: 0, zone: 'PlayArea' }, 0, reg.getCard(ingoldCode));
  const bowman = spawnEntity(state, bowmanCode, { scope: 'seat', seat: 0, zone: 'PlayArea' }, 0, reg.getCard(bowmanCode));

  // Attach CUSTOM-ROYAL-DECREE to Guthlaf & give Guthlaf 1 resource -> Guthlaf becomes a Gondor + Dwarf Hero!
  spawnEntity(state, 'CUSTOM-ROYAL-DECREE', { scope: 'attached', hostId: guthlaf.entityId }, 0, reg.getCard('CUSTOM-ROYAL-DECREE'));
  guthlaf.resources = 1;

  const effGuthlaf = getEffectiveCard(state, reg, guthlaf.entityId);
  assert.equal(effGuthlaf.effectiveType, 'Hero');
  assert.ok(effGuthlaf.keywords.includes('Sentinel'), 'Guthlaf gained Sentinel from himself being a Gondor Hero via ctx.l2!');
  assert.equal(effGuthlaf.willpower, 2, 'Guthlaf gained +1 WP from Dáin Ironfoot via ctx.l2 Dwarf trait!');
  assert.equal(getEffectiveCard(state, reg, ingold.entityId).willpower, 0 + 1, 'Ingold (printed 0 WP) counted custom-promoted Hero Guthlaf resource via ctx.l2!');

  // Spawn Watcher in the Water in StagingArea (0 physical EngagementArea enemies, 1 VIRTUAL engaged enemy!)
  const watcher = spawnEntity(
    state,
    WatcherInTheWaterCard.code,
    { scope: 'shared', zone: 'StagingArea' },
    null,
    WatcherInTheWaterCard
  );
  assert.equal(state.seats[0].zones.EngagementArea.length, 0, '0 physical enemies in EngagementArea');

  const amarId = state.seats[0].zones.PlayArea[1];
  const halbId = state.seats[0].zones.PlayArea[2];
  assert.ok(
    getEffectiveCard(state, reg, amarId).spheres.includes('Tactics'),
    'Amarthiúl gained Tactics sphere from virtual engagement with Watcher in the Water!'
  );
  assert.equal(
    getEffectiveCard(state, reg, halbId).doesNotExhaustToQuest,
    true,
    'Halbarad gained doesNotExhaustToQuest from virtual engagement with Watcher!'
  );
  assert.equal(
    getEffectiveCard(state, reg, bowman.entityId).attack,
    2,
    'Fornost Bowman gained +1 ATK from virtual engagement with Watcher!'
  );
  assert.equal(
    getEffectiveCard(state, reg, watcher.entityId).defense,
    3,
    'Tactics Aragorn reduced virtually-engaged Watcher DEF from 4 -> 3!'
  );
}

// ============================================================================
// 4. AUDIT #4: Official Rotating `ENCOUNTER_ENGAGEMENT_CHECKS`
//    (Highest engagementCost first, Tie-Breaker prompt, ZERO duplicate enemy pulls!)
// ============================================================================
{
  reg.registerCards([
    defineCard({ code: 'AUDIT-FOE-20', title: 'Scout Orc (20)', type: 'Enemy', engagementCost: 20, threat: 1, attack: 2, defense: 1, hitPoints: 2 }),
    defineCard({ code: 'AUDIT-FOE-30A', title: 'Uruk Captain A (30)', type: 'Enemy', engagementCost: 30, threat: 2, attack: 3, defense: 2, hitPoints: 4 }),
    defineCard({ code: 'AUDIT-FOE-30B', title: 'Uruk Captain B (30)', type: 'Enemy', engagementCost: 30, threat: 2, attack: 3, defense: 2, hitPoints: 4 }),
  ]);

  const aragornCode = catalog.codeByIndex.get(0);
  const gimliCode = catalog.codeByIndex.get(3);
  const questCode = catalog.codeByIndex.get(118);

  const state = createGameState(
    {
      scenarioCode: 'AUDIT-4',
      seed: 1004,
      seats: [
        { seatId: 0, heroCodes: [aragornCode], deckCodes: [], startingThreatOverride: 32 },
        { seatId: 1, heroCodes: [gimliCode], deckCodes: [], startingThreatOverride: 31 },
      ],
      questCodes: [questCode],
    },
    reg
  );

  const foe20 = spawnEntity(state, 'AUDIT-FOE-20', { scope: 'shared', zone: 'StagingArea' }, null, reg.getCard('AUDIT-FOE-20'));
  const foe30A = spawnEntity(state, 'AUDIT-FOE-30A', { scope: 'shared', zone: 'StagingArea' }, null, reg.getCard('AUDIT-FOE-30A'));
  const foe30B = spawnEntity(state, 'AUDIT-FOE-30B', { scope: 'shared', zone: 'StagingArea' }, null, reg.getCard('AUDIT-FOE-30B'));

  state.continuationStack.push({
    kind: 'ENGAGEMENT_CHECK_LOOP',
    nextSeat: 0,
    consecutivePasses: 0,
  });

  // 1. Seat 0 sees tie at highest engagementCost = 30 (30A vs 30B; 20 is excluded!)
  let p = drainPipeline(state, reg);
  assert.ok(p && p.kind === 'ENGAGEMENT_TIEBREAKER' && p.seatId === 0);
  assert.equal(p.legalOptions.length, 2, 'Tie-breaker only offers the two 30-cost enemies, NOT the 20-cost enemy');

  // Seat 0 chooses 30B -> 30B engages Seat 0; Seat 1 automatically gets 30A; Seat 0 automatically gets 20!
  const pick30B = p.legalOptions.find((o) => o.entityId === foe30B.entityId);
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: pick30B.optionId,
  });

  assert.equal(p, null, 'Remaining single-highest engagement checks resolved automatically without prompts');
  assert.deepEqual(state.seats[0].zones.EngagementArea, [foe30B.entityId, foe20.entityId], 'Seat 0 engaged 30B then 20');
  assert.deepEqual(state.seats[1].zones.EngagementArea, [foe30A.entityId], 'Seat 1 engaged 30A (zero duplicate pull!)');
  assert.equal(state.sharedZones.StagingArea.length, 0, 'StagingArea completely cleared of engageable enemies');
}

// ============================================================================
// 5. AUDIT #5 & #6: Full 7-Phase Interactive Playable Match in Pure Engine V2!
//    (Planning Play + Attach, Side Quest Select + Battle Commit + Aragorn Ready,
//     Travel + TravelCost, Optional Engage, Deal Shadows + Cross-Seat Sentinel +
//     Shadow Kills Defender -> Undefended Hero Assignment + Cross-Seat Ranged Attack + Refresh!)
// ============================================================================
{
  reg.registerCards([
    defineCard({
      code: 'AUDIT-ALLY-SQUIRE',
      title: 'Gondor Squire',
      type: 'Ally',
      sphere: 'Leadership',
      resourceCost: 1,
      willpower: 1,
      attack: 1,
      defense: 1,
      hitPoints: 1,
      traits: ['Gondor'],
    }),
    defineCard({
      code: 'AUDIT-KILLER-SHADOW',
      title: 'Ambush in the Dark',
      type: 'Treachery',
      category: 'encounter',
      threat: 0,
      // When flipped as a Shadow card, deals 2 damage to the defending character (killing 1-HP Gondor Squire!)
      shadowEffect: ({ defenderId }) =>
        defenderId !== null ? [Effects.dealDamage(defenderId, 2, 'encounter')] : [],
    }),
    defineCard({
      code: 'AUDIT-TRAVEL-LOC',
      title: 'Watchtower of Cardolan',
      type: 'Location',
      category: 'encounter',
      threat: 2,
      questPoints: 2,
      travelCost: (_st, _self, fp) => [Effects.changeThreat(fp, 1, 'encounter')],
    }),
    defineCard({
      code: 'AUDIT-ORC-RAIDER',
      title: 'Angmar Orc Raider',
      type: 'Enemy',
      category: 'encounter',
      engagementCost: 25,
      threat: 2,
      attack: 3,
      defense: 2,
      hitPoints: 5,
      traits: ['Orc'],
    }),
  ]);

  const aragornCode = catalog.codeByIndex.get(0);   // Aragorn (Leadership, Sentinel, WP 2, ATK 3, DEF 2, HP 5)
  const gimliCode = catalog.codeByIndex.get(3);     // Gimli (Tactics, WP 2, ATK 2, DEF 2, HP 5)
  const legolasCode = catalog.codeByIndex.get(4);   // Legolas (Tactics, Ranged, WP 1, ATK 3, DEF 1, HP 4)
  const bladeCode = catalog.codeByIndex.get(53);    // Blade of Gondolin (1 Tactics, Restricted, +1 ATK vs Orc!)
  const delaySQCode = catalog.codeByIndex.get(340); // Delay the Enemy (0 Tactics, Battle Side Quest, 8 QP)
  const questCode = catalog.codeByIndex.get(118);   // Flies and Spiders (8 QP)

  let state = createGameState(
    {
      scenarioCode: 'FULL-7-PHASE-V2',
      seed: 2027,
      firstPlayer: 0,
      seats: [
        // Seat 0: Aragorn + Gimli
        { seatId: 0, heroCodes: [aragornCode, gimliCode], deckCodes: ['AUDIT-ALLY-SQUIRE'] },
        // Seat 1: Legolas (Ranged)
        { seatId: 1, heroCodes: [legolasCode], deckCodes: [bladeCode] },
      ],
      questCodes: [questCode],
      // EncounterDeck order:
      // 1. Seat 0 staging reveal: AUDIT-TRAVEL-LOC
      // 2. Seat 1 staging reveal: AUDIT-ORC-RAIDER
      // 3. Combat shadow card dealt to AUDIT-ORC-RAIDER: AUDIT-KILLER-SHADOW!
      encounterDeckCodes: [],
    },
    reg
  );

  // Set exact EncounterDeck order (no shuffle after manual placement)
  state.sharedZones.EncounterDeck = [];
  const locEnt = spawnEntity(state, 'AUDIT-TRAVEL-LOC', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('AUDIT-TRAVEL-LOC'));
  const orcEnt = spawnEntity(state, 'AUDIT-ORC-RAIDER', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('AUDIT-ORC-RAIDER'));
  spawnEntity(state, 'AUDIT-KILLER-SHADOW', { scope: 'shared', zone: 'EncounterDeck' }, null, reg.getCard('AUDIT-KILLER-SHADOW'));

  // Give Seat 0 Delay the Enemy in Hand, and extra starting resources so Aragorn can pay 1 to ready after questing!
  const aragornId = state.seats[0].zones.PlayArea[0];
  const gimliId = state.seats[0].zones.PlayArea[1];
  const legolasId = state.seats[1].zones.PlayArea[0];
  state.entities[aragornId].resources = 1;
  const delaySQ = spawnEntity(state, delaySQCode, { scope: 'seat', seat: 0, zone: 'Hand' }, 0, reg.getCard(delaySQCode));

  // Helper that also JSON round-trips `state` at EVERY prompt to guarantee 100% full-game serialization!
  function stepWithJsonCheck(pickOption) {
    assert.ok(state.pendingPrompt, 'Expected a pendingPrompt');
    state = JSON.parse(JSON.stringify(state));
    const opt = pickOption(state.pendingPrompt);
    assert.ok(opt, `Could not find matching option in prompt '${state.pendingPrompt.kind}': ${JSON.stringify(state.pendingPrompt.legalOptions)}`);
    submitPromptDecision(state, reg, {
      promptId: state.pendingPrompt.promptId,
      seatId: state.pendingPrompt.seatId,
      optionId: opt.optionId,
    });
    return advanceGame(state, reg, { stopAtRoundBarrier: true });
  }

  // --- PHASE 1 (Resource) -> advances automatically into PHASE 2 (Planning) for Seat 0! ---
  let prompt = advanceGame(state, reg, { stopAtRoundBarrier: true });
  assert.equal(state.phase, 'Planning');
  assert.equal(prompt.kind, 'PLANNING_ACTION');
  assert.equal(prompt.seatId, 0);

  // Seat 0 plays Gondor Squire (1 Leadership) AND Delay the Enemy (0 Tactics Side Quest), then passes Planning
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.label.includes('Gondor Squire')));
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === delaySQ.entityId));
  // Seat 0 now has 0 playable cards left -> auto-advanced to Seat 1 Planning!
  assert.equal(prompt.kind, 'PLANNING_ACTION');
  assert.equal(prompt.seatId, 1);

  // Seat 1 plays Blade of Gondolin (1 Tactics) -> only 1 Hero on Seat 1? No, 3 Heroes in play (Aragorn, Gimli, Legolas)!
  // So `PLANNING_ATTACH_HOST` asks Seat 1 which Hero gets Blade of Gondolin -> attach to Legolas!
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.label.includes('Blade of Gondolin')));
  assert.equal(prompt.kind, 'TARGET');
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === legolasId));

  // --- PHASE 3 (Quest): Choose Active Quest (Main Quest vs Delay the Enemy [Battle])! ---
  assert.equal(state.phase, 'Quest');
  assert.equal(prompt.kind, 'QUEST_SELECT_TARGET');
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === delaySQ.entityId));
  assert.equal(state.activeQuestTargetId, delaySQ.entityId, 'Delay the Enemy selected as active Battle quest');

  // Seat 0 commits Aragorn (ATK 3 in Battle!) -> triggers Aragorn's Response to spend 1 resource & ready!
  assert.equal(prompt.kind, 'QUEST_COMMIT');
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === aragornId));
  assert.equal(prompt.kind, 'RESPONSE_WINDOW');
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.optionId === 'resp-0')); // Ready Aragorn!
  assert.equal(state.entities[aragornId].exhausted, false, 'Aragorn readied via Response while still committed!');

  // Seat 0 commits Gimli (ATK 2 in Battle!), then finishes committing; Seat 1 finishes committing (keeps Legolas ready for Ranged combat)
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === gimliId));
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.isPass));
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.isPass));

  // Staging revealed Watchtower (2 threat) + Orc Raider (2 threat) = 4 threat vs Battle ATK (3 + 2 = 5) -> +1 progress on Delay the Enemy!
  assert.equal(state.entities[delaySQ.entityId].progress, 1, 'Battle quest placed 1 progress (5 ATK - 4 threat) on Delay the Enemy');

  // --- PHASE 4 (Travel): Travel to Watchtower of Cardolan (+1 threat travelCost on First Player Seat 0!) ---
  assert.equal(state.phase, 'Travel');
  assert.equal(prompt.kind, 'TRAVEL_CHOICE');
  const threatBeforeTravel = state.seats[0].threat;
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === locEnt.entityId));
  assert.deepEqual(state.sharedZones.ActiveLocation, [locEnt.entityId]);
  assert.equal(state.seats[0].threat, threatBeforeTravel + 1, 'Travel cost (+1 threat) resolved');

  // --- PHASE 5 (Encounter): Seat 0 passes Optional Engage, Seat 1 optionally engages Angmar Orc Raider! ---
  assert.equal(state.phase, 'Encounter');
  assert.equal(prompt.kind, 'OPTIONAL_ENGAGE');
  assert.equal(prompt.seatId, 0);
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.isPass));
  assert.equal(prompt.kind, 'OPTIONAL_ENGAGE');
  assert.equal(prompt.seatId, 1);
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === orcEnt.entityId));
  assert.ok(state.seats[1].zones.EngagementArea.includes(orcEnt.entityId), 'Orc Raider engaged with Seat 1');

  // --- PHASE 6 (Combat):
  // 1) Shadow card (`AUDIT-KILLER-SHADOW`) automatically dealt to Orc Raider!
  // 2) Seat 1 declares defender: verify Seat 0's ready Aragorn (`Sentinel`) IS offered cross-seat, AND Seat 1's Legolas is offered!
  //    Wait: let's also move Gondor Squire to Seat 1 (or let Seat 1 have a 1-HP ally, OR test Aragorn Sentinel / Squire death)!
  //    Even better: let's check that Aragorn [Sentinel P1] IS in `legalOptions`, and let's test Shadow killing defender on a 1-HP defender!
  assert.equal(state.phase, 'Combat');
  assert.equal(prompt.kind, 'COMBAT_DECLARE_DEFENDER');
  assert.equal(prompt.seatId, 1);
  assert.ok(
    prompt.legalOptions.some((o) => o.entityId === aragornId && o.label.includes('Sentinel')),
    'Cross-seat Sentinel Aragorn (Seat 0) is offered as a legal defender for Seat 1!'
  );

  // Give Legolas 2 prior damage (remaining HP = 2) and declare Legolas? No, Seat 1 only has 1 Hero (Legolas), if Legolas dies Seat 1 is eliminated!
  // Instead, let's test BOTH: give Seat 1 a second Hero (Éowyn) and let 1-HP Gondor Squire have Sentinel (or control by Seat 1) so Shadow kills Squire -> turns attack UNDEFENDED -> Seat 1 gets `COMBAT_ASSIGN_UNDEFENDED` prompt to assign all 3 Orc damage to Legolas!
  const squireEnt = Object.values(state.entities).find((e) => e.code === 'AUDIT-ALLY-SQUIRE');
  assert.ok(squireEnt);
  // Let's check: if Aragorn (5 HP, 2 DEF) defends, Shadow deals 2 damage to Aragorn (5 -> 3 HP), then Orc attack (3 ATK - 2 DEF = 1 dmg) deals 1 more damage to Aragorn (total 3 damage)!
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === aragornId));
  assert.equal(
    state.entities[aragornId].damage,
    3,
    'Sentinel Aragorn took 2 damage from Shadow card + 1 combat damage (3 ATK - 2 DEF) = 3 total!'
  );

  // 3) Player Attacks: Seat 0 has ready Gondor Squire (not Ranged) -> cannot attack Seat 1's Orc -> auto-advances to Seat 1!
  //    Seat 1 attacks Orc Raider (DEF 2, HP 5) with Legolas + Blade of Gondolin (+1 ATK vs Orc = 4 ATK) -> deals 2 damage!
  assert.equal(prompt.kind, 'COMBAT_CHOOSE_ENEMY');
  assert.equal(prompt.seatId, 1);
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === orcEnt.entityId));
  assert.equal(prompt.kind, 'COMBAT_DECLARE_ATTACKERS');
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.entityId === legolasId));
  prompt = stepWithJsonCheck((p) => p.legalOptions.find((o) => o.optionId === 'launch'));
  assert.equal(orcEnt.damage || state.entities[orcEnt.entityId].damage, 2, 'Legolas + Blade of Gondolin (4 ATK vs Orc - 2 DEF) dealt 2 damage!');

  // --- PHASE 7 (Refresh): All characters ready, threat +1, First Player passes from Seat 0 -> Seat 1, Round 1 barrier reached! ---
  assert.equal(prompt, null, 'Round 1 completed cleanly to synchronization barrier');
  assert.equal(state.atRoundEndBarrier, true);
  assert.equal(state.firstPlayer, 1, 'First Player token passed clockwise from Seat 0 -> Seat 1');
  assert.equal(state.entities[aragornId].exhausted, false, 'Exhausted characters readied in Refresh Phase');
  assert.equal(state.entities[legolasId].exhausted, false);
}

// ============================================================================
// 6. Explicit Test: Shadow Effect Destroying Defender Converts Attack to UNDEFENDED! + Cross-Seat Ranged Kill!
// ============================================================================
{
  const aragornCode = catalog.codeByIndex.get(0); // Seat 0 Hero 1 (HP 5)
  const gimliCode = catalog.codeByIndex.get(3);   // Seat 0 Hero 2 (HP 5)
  const legolasCode = catalog.codeByIndex.get(4); // Seat 1 Hero (Ranged, ATK 3)
  const questCode = catalog.codeByIndex.get(118);

  const state = createGameState(
    {
      scenarioCode: 'SHADOW-KILLS-DEFENDER-TEST',
      seed: 2028,
      firstPlayer: 0,
      seats: [
        { seatId: 0, heroCodes: [aragornCode, gimliCode], deckCodes: [] },
        { seatId: 1, heroCodes: [legolasCode], deckCodes: [] },
      ],
      questCodes: [questCode],
    },
    reg
  );

  const aragornId = state.seats[0].zones.PlayArea[0];
  const gimliId = state.seats[0].zones.PlayArea[1];
  const legolasId = state.seats[1].zones.PlayArea[0];

  // Seat 0 has 1-HP Gondor Squire & engaged Angmar Orc Raider (ATK 3, DEF 2, HP 5) with AUDIT-KILLER-SHADOW dealt!
  const squire = spawnEntity(state, 'AUDIT-ALLY-SQUIRE', { scope: 'seat', seat: 0, zone: 'PlayArea' }, 0, reg.getCard('AUDIT-ALLY-SQUIRE'));
  const orc = spawnEntity(state, 'AUDIT-ORC-RAIDER', { scope: 'seat', seat: 0, zone: 'EngagementArea' }, null, reg.getCard('AUDIT-ORC-RAIDER'));
  spawnEntity(state, 'AUDIT-KILLER-SHADOW', { scope: 'shadow', enemyId: orc.entityId }, null, reg.getCard('AUDIT-KILLER-SHADOW'));

  state.phase = 'Combat';
  state.continuationStack.push(
    { kind: 'COMBAT_PLAYER_ATTACK_SEAT_LOOP', remainingSeats: [0, 1], attackedEnemyIdsThisSeat: [] },
    { kind: 'COMBAT_ENEMY_ATTACK_QUEUE', remainingAttacks: [{ enemyId: orc.entityId, defendingSeat: 0 }] }
  );

  // 1. Seat 0 declares 1-HP Gondor Squire as defender
  let p = drainPipeline(state, reg);
  assert.equal(p.kind, 'COMBAT_DECLARE_DEFENDER');
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: p.legalOptions.find((o) => o.entityId === squire.entityId).optionId,
  });

  // 2. Shadow deals 2 damage -> Gondor Squire DIES -> Attack immediately becomes UNDEFENDED -> prompts Seat 0 to assign all 3 damage to Aragorn or Gimli!
  assert.ok(state.seats[0].zones.PlayerDiscard.includes(squire.entityId), 'Defender Gondor Squire died to Shadow effect');
  assert.ok(p && p.kind === 'COMBAT_ASSIGN_UNDEFENDED', 'Attack converted to UNDEFENDED after Shadow killed defender!');
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: p.legalOptions.find((o) => o.entityId === gimliId).optionId,
  });
  assert.equal(state.entities[gimliId].damage, 3, 'Gimli took all 3 undefended damage (now Gimli has +3 ATK = 5 ATK!)');

  // 3. Seat 0 attacks Orc Raider (DEF 2, HP 5) combining own Gimli (5 ATK) + Seat 1's Ranged Legolas (3 ATK) = 8 ATK -> 6 damage -> DESTROYS Orc Raider!
  assert.equal(p.kind, 'COMBAT_CHOOSE_ENEMY');
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: p.legalOptions.find((o) => o.entityId === orc.entityId).optionId,
  });
  assert.equal(p.kind, 'COMBAT_DECLARE_ATTACKERS');
  assert.ok(
    p.legalOptions.some((o) => o.entityId === legolasId && o.label.includes('Ranged')),
    'Teammate Ranged Legolas (Seat 1) is offered to join Seat 0 attack!'
  );
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: p.legalOptions.find((o) => o.entityId === gimliId).optionId,
  });
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: p.legalOptions.find((o) => o.entityId === legolasId).optionId,
  });
  p = submitPromptDecision(state, reg, {
    promptId: p.promptId,
    seatId: 0,
    optionId: 'launch',
  });
  assert.ok(
    state.sharedZones.EncounterDiscard.includes(orc.entityId),
    'Combined Gimli + Cross-Seat Ranged Legolas destroyed Angmar Orc Raider!'
  );
}

console.log(
  'Lulus · Audit v1.4-arch3 — JSON-Safe eventUid Cancel, Interactive Target/Choice Prompts (Glorfindel & Beravor), Pure Layer2Snapshot + Virtual Engagement Scaling, Official Rotating Engagement Loop + Tie-Breaker, & Full 7-Phase Interactive Playable Engine V2 (Sentinel, Ranged, Shadow->Undefended)!'
);
