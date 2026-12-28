'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'cards.json'), 'utf8'));
const engineSrc = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
const expSrc = fs.readFileSync(path.join(__dirname, 'expansions.js'), 'utf8');
const EngineV2 = require('./dist/engine-v2.cjs');

const env = new Function('data', engineSrc + `
  return {
    C, scenarios, START_QUEST, game, coop, init, setup, card, by, pull,
    freshCamp, conclude, nextConfig, setupRoster, buildDeck, deckStatus, eligible, penaltyFor, chooseMember, campaignHeroIds,
    stageNum, match, wp, atk, def, hp, life, risk, will, danger, goal,
    questCardsInPlay, sorceryCount, isNight, clueCount, activeBattle, isIndestructible, skipEngagementChecks,
    progress, damage, engage, reveal, travel, combat, refresh, check,
    flipDayNightSolo, flipThaurdirBoard, reanimateCardSolo, rescueCapturedSolo, advanceRhudaurSolo,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, scenarios, coop } = env;

function runGen(gen, decide = () => 0, maxSteps = 120) {
  try {
    let r = gen.next(), steps = 0;
    while (!r.done && steps++ < maxSteps) {
      const k = decide(r.value, env.S, steps);
      if (k === 'STOP') return r;
      r = gen.next(k);
    }
    return r;
  } catch (e) {
    if (e && typeof e === 'object' && 'win' in e) return { done: true, value: e };
    throw e;
  }
}

// ============================================================================
// 1. Catalog & Metadata: 201 MEC108 Cards (#377..#577) & 9 Scenarios (sc=5..13)
// ============================================================================
assert.equal(C.length, 578, 'cards.json must have 578 entries (377 prior + 201 MEC108)');
const mec108Cards = C.filter(c => c.pack === 'mec108');
assert.equal(mec108Cards.length, 201, 'MEC108 must have 201 unique cards');
assert.equal(scenarios.length, 14, 'Total installed scenarios must be 14 (3 Core + 2 MEC102 + 9 MEC108)');
assert.deepEqual(scenarios.slice(5, 14), [
  'Intruders in Chetwood',
  'The Weather Hills',
  "Deadmen's Dike",
  'The Wastes of Eriador',
  'Escape from Mount Gram',
  'Across the Ettenmoors',
  'The Treachery of Rhudaur',
  'The Battle of Carn Dûm',
  'The Dread Realm'
]);

// ============================================================================
// 2. Smoke Test: All 9 Scenarios Initialize & Run Cleanly in Solo & 2P Co-op
// ============================================================================
for (let sc = 5; sc <= 13; sc++) {
  // Solo
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc, easy: true, detail: false, seed: 100 + sc });
  const g = env.game(cfg);
  const res = runGen(g, () => 0, 90);
  assert.ok(env.S && env.S.sc === sc, `Solo sc=${sc} initialized`);
  assert.ok(env.S.round >= 1 && (res.done || res.value?.opts?.length > 0), `Solo sc=${sc} progressed cleanly`);

  // Co-op 2P
  const cCfg = {
    id: 'co-' + sc,
    sc,
    first: 0,
    easy: true,
    detail: false,
    seed: 200 + sc,
    camp: null,
    seats: [
      { ids: [0, 1, 6], list: env.buildDeck([0, 1, 6], sc), support: false },
      { ids: [3, 4, 10], list: env.buildDeck([3, 4, 10], sc), support: false }
    ]
  };
  const cg = coop.game(cCfg);
  const cRes = runGen(cg, () => 0, 110);
  assert.ok(env.S && env.S.sc === sc && env.S.players?.length === 2, `Co-op 2P sc=${sc} initialized`);
  assert.ok(env.S.round >= 1 && (cRes.done || cRes.value?.opts?.length > 0), `Co-op 2P sc=${sc} progressed cleanly`);
}

// ============================================================================
// 3. Scenario-Specific Mechanics Verification
// ============================================================================

// Sc 5 (Chetwood): Iârion dynamic X = quest cards in play + Skip Engagement Checks
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 5, easy: false, detail: false, seed: 51 });
  env.init(cfg);
  const iarion = env.S.team.find(env.by(398));
  assert.ok(iarion, 'Iârion starts in play in Chetwood');
  assert.equal(env.questCardsInPlay(), 1, '1 main quest card in play initially');
  assert.equal(env.wp(iarion), 1);
  assert.equal(env.atk(iarion), 1);
  assert.equal(env.def(iarion), 1);
  // Add an Encounter Side Quest (438 Orc Ambush) to staging
  const sq = env.card(438);
  env.S.stage.push(sq);
  assert.equal(env.questCardsInPlay(), 2, 'Side Quest increases questCardsInPlay to 2');
  assert.equal(env.wp(iarion), 2, 'Iârion scales to 2 WP');
  assert.equal(env.skipEngagementChecks(), true, 'Stop the War Party skips engagement checks');
}

// Sc 6 (Weather Hills): Orc Deck & Hunting the Orcs -> Savage Counter-attack
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 6, easy: false, detail: false, seed: 61 });
  env.init(cfg);
  assert.equal(env.S.q, 378, 'Weather Hills starts on Stage 1 (378)');
  assert.ok(env.S.orcDeck.length > 0, 'Orc Deck populated at setup');
  assert.ok(env.S.stage.some(env.by(400)), 'Hunting the Orcs objective starts in staging');
}

// Sc 7 (Deadmen's Dike): Thaurdir Indestructible stays in play at 0 HP
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 7, easy: false, detail: false, seed: 71 });
  env.init(cfg);
  const thaurdir = env.S.stage.find(env.by(425)) || env.S.aside.find(env.by(425)) || env.card(425);
  if (!env.S.stage.includes(thaurdir)) env.S.stage.push(thaurdir);
  assert.equal(env.isIndestructible(thaurdir), true, 'Thaurdir (425) is Indestructible');
  const maxHp = env.hp(thaurdir);
  runGen(env.damage(thaurdir, maxHp + 3));
  assert.equal(env.life(thaurdir), 0, 'Thaurdir reaches 0 remaining HP');
  assert.ok(env.S.stage.includes(thaurdir), 'Indestructible Thaurdir stays in play at 0 HP');
}

// Sc 8 (Wastes of Eriador): Daybreak / Nightfall toggle & rules
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 8, easy: false, detail: false, seed: 81 });
  env.init(cfg);
  assert.equal(env.isNight(), false, 'Starts at Daybreak');
  assert.ok(env.S.stage.some(env.by(402)), 'Daybreak card in staging');
  assert.equal(env.skipEngagementChecks(), true, 'Daybreak skips engagement checks');
  runGen(env.flipDayNightSolo());
  assert.equal(env.isNight(), true, 'Flipped to Nightfall');
  assert.ok(env.S.stage.some(env.by(403)), 'Nightfall card replaces Daybreak');
  assert.equal(env.skipEngagementChecks(), false, 'Nightfall enables engagement checks');
}

// Sc 9 (Escape from Mount Gram): Captured hero & card rescue
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 9, easy: false, detail: false, seed: 91 });
  const g = env.game(cfg);
  runGen(g, (p) => (env.S && !env.S.setting ? 'STOP' : 0), 30);
  assert.equal(env.S.q, 386, 'Mount Gram advances to Stage 2 (386) after setup');
  assert.ok(env.S.captured.length + env.S.questCaptured.length >= 2, 'Two starting heroes captured during Mount Gram setup');
  assert.equal(env.S.team.filter(c => c.type === 'Hero').length, 1, 'Only 1 hero starts uncaptured');
  const pool = env.S.captured.length ? env.S.captured : env.S.questCaptured;
  const rescuedHero = pool.find(c => c.type === 'Hero');
  assert.ok(rescuedHero, 'Captured hero found');
  pool.splice(pool.indexOf(rescuedHero), 1);
  env.rescueCapturedSolo([rescuedHero]);
  assert.ok(env.S.team.includes(rescuedHero), 'Rescued hero returns to play');
}

// Sc 10 (Across the Ettenmoors): Safe Location skips engagement checks
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 10, easy: false, detail: false, seed: 101 });
  env.init(cfg);
  const safeLoc = env.card(484);
  assert.equal(safeLoc.safe, true, 'Safe location has safe flag');
  env.S.loc = safeLoc;
  assert.equal(env.skipEngagementChecks(), true, 'Active Safe location skips engagement checks');
}

// Sc 11 (Treachery of Rhudaur): Time 5 countdown -> Stage 2 & Clues reduce goal
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 11, easy: false, detail: false, seed: 111 });
  env.init(cfg);
  assert.equal(env.S.q, 391);
  assert.equal(env.S.questTime, 5, 'Rhudaur Stage 1 starts with Time 5');
  assert.equal(env.S.stage.filter(c => c.type === 'Encounter Side Quest').length, 3, '3 investigation side quests in staging');
  runGen(env.advanceRhudaurSolo());
  assert.equal(env.S.q, 392, 'Advanced to Stage 2 (392)');
  const baseGoal = env.goal();
  assert.equal(baseGoal, 30, 'Stage 2 goal is 30 with 0 Clues');
  env.S.team[0].a.push(env.card(404)); // Attach Clue
  assert.equal(env.clueCount(), 1, '1 Clue attached');
  assert.equal(env.goal(), 25, 'Each Clue reduces Stage 2 goal by 5');
}

// Sc 12 (Battle of Carn Dûm): Battle keyword + Thaurdir flip + win at >=15 progress
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 12, easy: false, detail: false, seed: 121 });
  env.init(cfg);
  assert.equal(env.S.q, 393);
  assert.equal(env.activeBattle(), true, 'Carn Dûm Stage 1 has Battle keyword');
  const thaurdir = env.S.stage.find(env.by(515));
  assert.ok(thaurdir, 'Thaurdir Captain (515) starts in staging');
  env.flipThaurdirBoard();
  assert.ok(env.S.stage.some(env.by(407)), 'Thaurdir flips to Champion (407)');
  // Move to Stage 2 with >= 15 progress -> Indestructible removed -> defeating Thaurdir wins!
  env.S.q = 394;
  env.S.progress = 15;
  const champ = env.S.stage.find(env.by(407));
  assert.equal(env.isIndestructible(champ), false, 'Thaurdir loses Indestructible at >=15 progress on Stage 2');
  runGen(env.damage(champ, env.hp(champ) + 5));
  assert.equal(env.S.end?.win, true, 'Defeating Thaurdir on Carn Dûm Stage 2 wins the scenario');
}

// Sc 13 (Dread Realm): Reanimated Dead token + Daechanar Sorcery shield + Stage 3 win
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 13, easy: false, detail: false, seed: 131 });
  env.init(cfg);
  assert.equal(env.S.q, 395);
  const deadBefore = env.S.fight.length;
  env.reanimateCardSolo(env.card(12), 0);
  const reanim = env.S.fight.find(env.by(408));
  assert.ok(reanim && env.S.fight.length === deadBefore + 1, 'Reanimated Dead (408) spawned engaged');
  assert.equal(env.atk(reanim), 2);
  // Stage 2 (396): Daechanar cancels damage by discarding 1 Sorcery; defeating him advances to Stage 3 (397)
  env.S.q = 396;
  const daechanar = env.card(527);
  env.S.stage.push(daechanar);
  const sorc = env.card(536);
  env.S.stage.push(sorc);
  assert.ok(env.sorceryCount() >= 1, 'Sorcery counted');
  runGen(env.damage(daechanar, 5));
  assert.equal(daechanar.d, 0, 'Daechanar cancels damage while Sorcery in play');
  // Clear Sorcery -> Daechanar takes damage and defeating him advances to Stage 3 (397 Daechanar's Fall)
  env.S.stage = env.S.stage.filter(x => x === daechanar);
  env.S.questGear = [];
  assert.equal(env.sorceryCount(), 0);
  runGen(env.damage(daechanar, env.hp(daechanar) + 2));
  assert.equal(env.S.q, 397, 'Defeating Daechanar on Stage 2 advances to Stage 3 (397)');
  // Stage 3 (397): Clearing all remaining locations via progress wins The Dread Realm!
  env.S.loc = null;
  runGen(env.progress(20));
  assert.equal(env.S.end?.win, true, 'Clearing all locations on Stage 3 wins The Dread Realm');
}

// ============================================================================
// 4. 9-Chapter Angmar Awakened Campaign Progression (sc=5 -> 13 end-to-end!)
// ============================================================================
{
  const camp = env.freshCamp([0, 1, 6], 'angmar-test', false, 'angmar9');
  assert.equal(camp.mode, 'angmar9');
  assert.ok(!env.campaignHeroIds(camp, 5).includes(302), 'Hero Amarthiúl (#302) locked before sc=12 in angmar9');
  assert.ok(env.campaignHeroIds(camp, 12).includes(302), 'Hero Amarthiúl (#302) unlocked at sc=12 in angmar9');

  let curCfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 5, easy: true, detail: false, seed: 305, camp });
  for (let sc = 5; sc <= 13; sc++) {
    assert.equal(curCfg.sc, sc, `Campaign chapter config is sc=${sc}`);
    env.init(curCfg);
    env.S.end = { win: true, msg: 'Chapter ' + (sc - 4) + ' cleared' };
    const rest = env.conclude();
    if (sc < 13) {
      assert.equal(rest.sc, sc + 1, `Concluding sc=${sc} advances to sc=${sc + 1}`);
      if (sc === 5) {
        // Regular swap at sc=6 adds +1 penalty
        const prevPen = env.penaltyFor(rest);
        env.chooseMember(rest, 0, 3);
        assert.equal(env.penaltyFor(rest), prevPen + 1, 'Voluntary hero swap at sc=6 adds +1 penalty');
        env.chooseMember(rest, 0, rest.base[0]); // revert
      }
      if (sc === 7 || sc === 11) {
        // Free hero swap at sc=8 (after Deadmen's Dike) and sc=12 (after Rhudaur) adds 0 penalty!
        const prevPen = env.penaltyFor(rest);
        const swapTarget = sc === 11 ? 302 : 4;
        assert.ok(env.eligible(rest, 0).includes(swapTarget), `Hero #${swapTarget} eligible at sc=${sc + 1}`);
        env.chooseMember(rest, 0, swapTarget);
        assert.equal(env.penaltyFor(rest), prevPen, `Free hero swap at sc=${sc + 1} adds 0 penalty`);
      }
      curCfg = env.nextConfig(rest, 300 + sc + 1);
    } else {
      assert.equal(rest.camp.completed, true, 'Concluding sc=13 completes the 9-chapter Angmar Awakened campaign');
      assert.equal(rest.camp.log.length, 9, 'All 9 chapters recorded in campaign journal');
    }
  }
}

// ============================================================================
// 5. Engine V2 TypeScript Catalog & 5-Layer Projection for MEC108
// ============================================================================
{
  const catalog = EngineV2.createFullCatalogRegistry(data);
  assert.equal(catalog.registry.size, 578, 'V2 catalog hydrates all 578 cards');
  assert.equal(catalog.scenarios.length, 14, 'V2 catalog registers all 14 scenarios');
  assert.deepEqual(catalog.campaign.modes.angmar9, [5, 6, 7, 8, 9, 10, 11, 12, 13], 'V2 campaign registers angmar9');

  // Project live Chetwood board with Iârion + Orc Ambush + Boon #540
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 5, easy: false, detail: false, seed: 55 });
  env.init(cfg);
  const iarion = env.S.team.find(env.by(398));
  const sq = env.card(438);
  env.S.stage.push(sq);
  const orc = env.card(409);
  env.S.stage.push(orc);
  const aragorn = env.S.team.find(env.by(0));
  aragorn.a.push(env.card(540)); // Iârion's Pendant (+1 WP)

  const proj = EngineV2.projectLiveTableToV2(env.S, { dataset: data });
  assert.ok(proj, 'V2 projection succeeds on MEC108 sc=5');
  const effIarion = EngineV2.inspectLiveCardV2(env.S, iarion, { dataset: data });
  assert.equal(effIarion.willpower, 2, 'V2 Iârion WP = 2 (1 main + 1 side quest)');
  assert.equal(effIarion.attack, 2, 'V2 Iârion ATK = 2');
  const effOrc = EngineV2.inspectLiveCardV2(env.S, orc, { dataset: data });
  assert.equal(effOrc.threat, env.risk(orc), 'V2 Orc Ambush +1 Threat matches V1');
  assert.equal(effOrc.attack, env.atk(orc), 'V2 Orc Ambush +1 ATK matches V1');
  const effAragorn = EngineV2.inspectLiveCardV2(env.S, aragorn, { dataset: data });
  assert.equal(effAragorn.willpower, env.wp(aragorn), 'V2 Boon #540 (+1 WP) matches V1');
}

// ============================================================================
// 6. Expansion Toggle ON/OFF for MEC108
// ============================================================================
{
  const store = {};
  const ctx = {
    paths: {},
    localStorage: {
      getItem: k => store[k] ?? null,
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    window: {},
    document: { addEventListener: () => {} },
    buildState: { sc: 12, campMode: 'angmar9', ids: [0, 1, 6] },
    lobby: { sc: 12, campaign: true, campMode: 'angmar9', seats: [{ ids: [0, 1, 6], auto: false }] }
  };
  const noop = () => {};
  const exp = new Function(
    'paths', 'localStorage', 'window', 'document', 'buildState', 'lobby',
    'main8', 'hubControls', 'action', 'showSetup', 'renderLobby', 'app', 'btn', 'icon', 'popup', 'attr', 'C', 'scenarios', 'trios',
    expSrc + '\nreturn ExpansionPack;'
  )(
    ctx.paths, ctx.localStorage, ctx.window, ctx.document, ctx.buildState, ctx.lobby,
    noop, () => '', noop, noop, noop, { querySelector: () => null }, () => '', () => '', noop, s => String(s), C, scenarios, [[0,1,2]]
  );
  assert.equal(exp.isEnabled('mec108'), true, 'MEC108 enabled by default');
  exp.toggle('mec108');
  assert.equal(exp.isEnabled('mec108'), false, 'MEC108 can be toggled OFF');
  assert.equal(ctx.buildState.sc, 0, 'Disabling MEC108 resets Solo sc from 12 to 0');
  assert.equal(ctx.buildState.campMode, 'core', 'Disabling MEC108 falls back angmar9 campMode to core');
  assert.equal(ctx.lobby.sc, 0, 'Disabling MEC108 resets Co-op lobby sc from 12 to 0');
}

console.log('Lulus · MEC108 Angmar Awakened Campaign (201 kartu, 9 skenario Solo & Co-op 2P, Kampanye 9 Bab, V2 5-Layer, & Toggle Ekspansi)!');
