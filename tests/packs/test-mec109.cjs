'use strict';
const assert = require('node:assert/strict');

const { loadDataset, readEngineSource, loadEngineV2, readClientFile } = require('../harness.cjs');
const data = loadDataset();
const engineSrc = readEngineSource();
const expSrc = readClientFile('views/expansions.js');
const EngineV2 = loadEngineV2();

const env = new Function('data', engineSrc + `
  return {
    C, scenarios, START_QUEST, starterDecks, allHeroIds, game, coop, init, setup, card, by, pull,
    freshCamp, conclude, nextConfig, setupRoster, buildDeck, deckStatus, verifyDeck, eligible, penaltyFor, chooseMember,
    isSaga, ringBearer, oneRing, ringExhausted, hobbitHeroCount, gandalfTopCard, toughnessOf, archeryOf, totalArchery,
    isAngmarFreeSwap, campStartSc, campLastSc, campRuleId,
    stageNum, match, trait, encCost, effectiveCost, wp, atk, def, hp, life, risk, will, danger, goal, isIndestructible,
    progress, damage, engage, reveal, travel, combat, refresh, check, removeField,
    resolveHideTestSolo, tickDoomMoriaSolo, triggerFrodosChoiceSolo, exhaustOneRingSolo,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, scenarios, starterDecks, coop } = env;

function runGen(gen, decide = () => 0, maxSteps = 140) {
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
// 1. Catalog, 2 Official Starter Decks & Neutral Gandalf Deck-Builder
// ============================================================================
assert.ok(C.length >= 753, 'Dataset must have at least 753 cards (578 prior + 175 MEC109)');
const mec109Cards = C.filter(c => c.pack === 'mec109');
assert.equal(mec109Cards.length, 175, 'MEC109 must have 175 unique cards (#578..#752)');
assert.ok(scenarios.length >= 20, 'Total installed scenarios must be at least 20 (14 prior + 6 MEC109 Saga)');
assert.deepEqual(scenarios.slice(14, 20), [
  'A Shadow of the Past',
  'A Knife in the Dark',
  'Flight to the Ford',
  'The Ring Goes South',
  'Journey in the Dark',
  'Breaking of the Fellowship',
]);

// Fellowship Frodo (#578, #579) excluded from standard 3-hero pool; Sam..Gandalf (#580..#584) included!
const heroPool = env.allHeroIds();
assert.ok(!heroPool.includes(578) && !heroPool.includes(579), 'Fellowship Frodo excluded from normal 3-hero pool');
for (const hid of [580, 581, 582, 583, 584]) {
  assert.ok(heroPool.includes(hid), `Hero #${hid} (${C[hid].name}) in allHeroIds()`);
}

// Both official MEC109 50-card Starter Decks validate cleanly
assert.ok(starterDecks.length >= 8, 'Total starter decks must be at least 8 (6 prior + 2 MEC109)');
const hobbitStarter = starterDecks.find(d => d.name === 'Stealth and Steadfastness');
const gandalfStarter = starterDecks.find(d => d.name === 'Wisdom and Wizardry');
assert.ok(hobbitStarter && hobbitStarter.list.length === 50, 'Stealth and Steadfastness has 50 cards');
assert.ok(gandalfStarter && gandalfStarter.list.length === 50, 'Wisdom and Wizardry has 50 cards');
assert.equal(env.deckStatus(hobbitStarter.heroes, hobbitStarter.list).ready, true);
assert.equal(env.deckStatus(gandalfStarter.heroes, gandalfStarter.list).ready, true);
env.verifyDeck(hobbitStarter.heroes, hobbitStarter.list);
env.verifyDeck(gandalfStarter.heroes, gandalfStarter.list);

// Auto-deck builder handles Neutral Gandalf (#584) + 2 arbitrary heroes without NaN quotas
const customGandalfDeck = env.buildDeck([584, 0, 10], 18, 'auto');
assert.equal(customGandalfDeck.length, 50, 'Auto-built deck with Neutral Gandalf Hero has 50 cards');
env.verifyDeck([584, 0, 10], customGandalfDeck);

// ============================================================================
// 2. Smoke Test: All 6 Saga Scenarios Run Cleanly in Solo & 2P Co-op
// ============================================================================
for (let sc = 14; sc <= 19; sc++) {
  const cfg = env.setupRoster({
    party: [580, 581, 583],
    build: 'preset',
    sc,
    easy: true,
    detail: false,
    seed: 900 + sc,
  });
  const g = env.game(cfg);
  const res = runGen(g, () => 0, 110);
  assert.ok(env.S && env.S.sc === sc, `Solo Saga sc=${sc} initialized`);
  assert.equal(
    env.S.team.filter(h => h.type === 'Hero').length >= 3 || env.S.ringSetAside || env.S.end,
    true,
    `Solo Saga sc=${sc} has heroes + Ring-bearer state`
  );
  assert.ok(res.done || res.value?.opts?.length > 0, `Solo Saga sc=${sc} progressed without throwing`);

  // 2P Co-op with Hobbit Starter + Gandalf Starter!
  const cCfg = {
    id: 'saga-co-' + sc,
    sc,
    first: 0,
    easy: true,
    detail: false,
    seed: 1200 + sc,
    camp: null,
    seats: [
      { ids: [...hobbitStarter.heroes], list: [...hobbitStarter.list], support: false },
      { ids: [...gandalfStarter.heroes], list: [...gandalfStarter.list], support: false },
    ],
  };
  const cg = coop.game(cCfg);
  const cRes = runGen(cg, () => 0, 120);
  assert.ok(env.S && env.S.sc === sc && env.S.players?.length === 2, `Co-op 2P Saga sc=${sc} initialized`);
  assert.ok(cRes.done || cRes.value?.opts?.length > 0, `Co-op 2P Saga sc=${sc} progressed cleanly`);
}

// ============================================================================
// 3. Saga Core Rules: Ring-bearer, Co-op Control Pass, Gandalf Top-Deck & Hobbits
// ============================================================================
{
  // Solo Hobbit party on sc=14: Frodo (#578) + Sam (#580) + Merry (#581) + Pippin (#583) = 4 Hobbit Heroes!
  const cfg = env.setupRoster({ party: [580, 581, 583], build: 'preset', sc: 14, easy: false, detail: false, seed: 42 });
  env.init(cfg);
  const rb = env.ringBearer();
  assert.ok(rb && rb.i === 578 && rb.ringBearer, 'Frodo Baggins (#578) auto-spawned as bonus 4th Hero Ring-bearer');
  assert.ok(env.oneRing() && rb.a.some(env.by(743)), 'The One Ring (#743) attached to Frodo');
  assert.equal(env.S.threat, 8 + 6 + 6, 'Frodo (0 threat cost) does not add threat; Sam+Merry+Pippin = 20 threat');
  assert.equal(env.hobbitHeroCount(), 4, 'All 4 heroes (Frodo, Sam, Merry, Pippin) count as Hobbit heroes');

  // Merry (#581) gets +4 ATK (4 Hobbit heroes), Pippin (#583) gives +4 engagement cost to Black Rider (35 -> 39)
  const merry = env.S.team.find(env.by(581));
  const rider = env.S.stage.find(env.by(616));
  assert.equal(env.atk(merry), 4, 'Merry (#581) gets +1 ATK per Hobbit hero (4)');
  assert.equal(env.encCost(rider), 39, 'Pippin (#583) adds +4 engagement cost to Black Rider (35 -> 39)');

  // Bill the Pony (#585) costs 0 because Sam Gamgee is in play, and gives +1 HP to all Hobbit characters!
  const bill = env.card(585);
  assert.equal(env.effectiveCost(bill), 0, 'Bill the Pony costs 0 when controlling Sam Gamgee');
  env.S.team.push(bill);
  assert.equal(env.hp(rb), 3, 'Bill the Pony gives Frodo +1 HP (2 -> 3)');
  assert.equal(env.hp(env.S.team.find(env.by(580))), 4, 'Bill the Pony gives Sam +1 HP (3 -> 4)');

  // Engaging Black Rider (EC 39 > Threat 20) triggers Sam Gamgee (ready + +1/+1/+1) and Pippin (draw 1 card)
  const sam = env.S.team.find(env.by(580));
  sam.t = true;
  const handBefore = env.S.hand.length;
  runGen(env.engage(rider));
  assert.equal(sam.t, false, 'Sam Gamgee readies when engaging higher-engagement-cost enemy');
  assert.equal(env.wp(sam), 4, 'Sam Gamgee gets +1 WP until end of round');
  assert.equal(env.atk(sam), 2, 'Sam Gamgee gets +1 ATK until end of round');
  assert.equal(env.def(sam), 2, 'Sam Gamgee gets +1 DEF until end of round');
  assert.equal(env.S.hand.length, handBefore + 1, 'Pippin draws 1 card when engaging higher-engagement-cost enemy');

  // If Ring-bearer leaves play while not set aside -> immediate LOSS!
  const lossRes = runGen(env.damage(rb, 10));
  assert.equal(env.S.end?.win, false, 'Ring-bearer defeat causes immediate game loss');

  // Co-op 2P: Ring-bearer starts with First Player (Seat 0) and passes to Seat 1 at Refresh!
  const cCfg = {
    id: 'rb-pass',
    sc: 14,
    first: 0,
    easy: true,
    detail: false,
    seed: 77,
    camp: null,
    seats: [
      { ids: [...hobbitStarter.heroes], list: [...hobbitStarter.list], support: false },
      { ids: [...gandalfStarter.heroes], list: [...gandalfStarter.list], support: false },
    ],
  };
  coop.test.init2(cCfg);
  assert.equal(env.ringBearer().ctrl, 0, 'Ring-bearer starts controlled by Seat 0');
  runGen(coop.test.refresh2());
  assert.equal(env.S.first, 1, 'First player token passed to Seat 1');
  assert.equal(env.ringBearer().ctrl, 1, 'Ring-bearer control transferred to new First Player (Seat 1)');
  assert.equal(env.oneRing().ctrl, 1, 'The One Ring control transferred with Ring-bearer');

  // Gandalf Hero (#584) plays top card of deck using all 4 sphere icons!
  const gCfg = env.setupRoster({ party: [...gandalfStarter.heroes], build: 'preset', sc: 14, easy: true, detail: false, seed: 88 });
  env.init(gCfg);
  env.S.setting = false;
  env.S.phase = 1;
  const gandalfHero = env.S.team.find(env.by(584));
  gandalfHero.r = 5;
  const loreCard = env.card(596); // Elrond Ally (Lore, cost 3 — no Lore hero in [Gandalf, Théodred, Éowyn]!)
  env.S.deck.unshift(loreCard);
  assert.equal(env.gandalfTopCard(), loreCard, 'Gandalf exposes top card of deck');
  assert.equal(env.match(gandalfHero, 'Lore', loreCard), true, 'Gandalf has Lore icon when paying for top card of deck');
}

// ============================================================================
// 4. Keywords & Signature Saga Scenario Mechanics (sc = 14..19)
// ============================================================================
{
  // Hide X + sc=14 Bucklebury Ferry (#612) win condition
  const cfg14 = env.setupRoster({ party: [580, 581, 583], build: 'preset', sc: 14, easy: true, detail: false, seed: 14 });
  env.init(cfg14);
  env.S.setting = false;
  // Explore Bag End (#608) -> advance to Stage 2 -> Stage 3 -> explore Bucklebury Ferry (#612) -> WIN
  runGen(env.progress(3)); // explores Bag End (3 QP) into Victory Display
  assert.equal(env.S.victory.some(env.by(608)), true, 'Bag End in Victory Display');
  runGen(env.progress(1)); // completes Stage 1 (1 QP) -> advances to Stage 2 (606)
  assert.equal(env.S.q, 606, 'Advanced to Stage 2: A Shortcut to Mushrooms');
  runGen(env.progress(14)); // advances to Stage 3 (607) & spawns Bucklebury Ferry (612)
  assert.equal(env.S.q, 607, 'Advanced to Stage 3: Escape to Buckland');
  const ferry = env.S.stage.find(env.by(612));
  assert.ok(ferry, 'Bucklebury Ferry added to staging at Stage 3');
  env.S.loc = env.pull(env.S.stage, ferry);
  const win14 = runGen(env.progress(9));
  assert.equal(win14.value?.win, true, 'Exploring Bucklebury Ferry wins A Shadow of the Past!');

  // sc=15 A Knife in the Dark: Stage 3 (#628) defeating all Nazgûl wins!
  const cfg15 = env.setupRoster({ party: [0, 3, 4], build: 'auto', sc: 15, easy: true, detail: false, seed: 15 });
  env.init(cfg15);
  env.S.setting = false;
  env.S.stage = env.S.stage.filter(c => c.i !== 629);
  runGen(env.progress(8)); // -> Stage 2 (627)
  assert.equal(env.S.q, 627);
  env.S.stage = env.S.stage.filter(c => c.i !== 632);
  runGen(env.progress(6)); // -> Stage 3 (628), adds Weathertop (630) & The Witch-king (744)
  assert.equal(env.S.q, 628);
  assert.ok(env.S.stage.some(env.by(744)), 'The Witch-king spawned at Weathertop Stage 3');
  // Defeat all Nazgûl enemies
  for (const nz of [...env.S.stage.filter(e => e.type === 'Enemy'), ...env.S.fight]) {
    runGen(env.damage(nz, 20));
  }
  assert.equal(env.S.end?.win, true, 'Defeating all Nazgûl at Weathertop wins A Knife in the Dark!');

  // sc=16 Flight to the Ford: An Evil Wound (#647) redirects Frodo damage to ringLife (15)
  const cfg16 = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 16, easy: true, detail: false, seed: 16 });
  env.init(cfg16);
  env.S.setting = false;
  assert.equal(env.S.ringLife, 15, 'Ring-bearer life starts at 15');
  const frodo16 = env.ringBearer();
  runGen(env.damage(frodo16, 4));
  assert.equal(frodo16.d, 0, 'An Evil Wound prevents normal damage tokens on Frodo');
  assert.equal(env.S.ringLife, 11, 'Ring-bearer life reduced from 15 to 11');

  // sc=17 The Ring Goes South: Watcher (#668) captures Frodo -> 6 damage rescues Frodo -> Doors of Durin (#674) wins!
  const cfg17 = env.setupRoster({ party: [0, 3, 4], build: 'auto', sc: 17, easy: true, detail: false, seed: 17 });
  env.init(cfg17);
  env.S.setting = false;
  env.S.q = 666;
  runGen(env.progress(12)); // advances to Stage 4 (667): Doors of Durin + Watcher captures Frodo!
  assert.equal(env.S.q, 667, 'Advanced to Stage 4: The Gates of Moria');
  assert.equal(env.S.loc?.i, 674, 'Doors of Durin is active location');
  assert.ok(env.S.capturedRingBearer, 'Watcher in the Water captured Ring-bearer');
  runGen(env.progress(5));
  assert.equal(env.S.loc.p, 0, 'Cannot place progress on Doors of Durin while Frodo is captured');
  const watcher = env.S.stage.find(env.by(668));
  runGen(env.damage(watcher, 6));
  assert.equal(env.S.capturedRingBearer, null, '6 damage on Watcher rescues Frodo!');
  assert.ok(env.ringBearer(), 'Frodo is back in play');
  runGen(env.progress(9));
  assert.equal(env.S.end?.win, true, 'Exploring Doors of Durin after rescuing Frodo wins The Ring Goes South!');

  // sc=18 Journey in the Dark: Doom Doom Doom -> The Balrog + The Great Bridge hero sacrifice strips Indestructible!
  const cfg18 = env.setupRoster({ party: [584, 0, 3], build: 'auto', sc: 18, easy: true, detail: false, seed: 18 });
  env.init(cfg18);
  env.S.setting = false;
  runGen(env.tickDoomMoriaSolo(10));
  const balrog = env.S.stage.find(env.by(693));
  assert.ok(balrog && env.isIndestructible(balrog), 'Doom reaching 0 spawns Indestructible Balrog (#693)');
  const bridge = env.card(699);
  env.S.loc = bridge;
  // Explore The Great Bridge and accept hero sacrifice (Gandalf, threat_cost 14!)
  runGen(env.progress(5, bridge), (prompt) => {
    if (prompt.title === 'You Cannot Pass!') {
      const idx = prompt.opts.findIndex(o => o.c?.i === 584);
      return idx >= 0 ? idx : 0;
    }
    return 0; // Yes to sacrifice
  });
  assert.equal(env.isIndestructible(balrog), false, 'Hero sacrifice on The Great Bridge strips Balrog Indestructible!');
  assert.equal(balrog.d, 14, 'Sacrificing Gandalf (TC 14) deals 14 damage to The Balrog!');

  // sc=19 Breaking of the Fellowship: Toughness X, Archery X, & Stage 3 progress milling Frodo's Choice -> Stage 4!
  const cfg19 = env.setupRoster({ party: [0, 3, 4], build: 'auto', sc: 19, easy: true, detail: false, seed: 19 });
  env.init(cfg19);
  env.S.setting = false;
  const captain = env.card(722); // Uruk-hai Captain (Toughness 2, HP 3)
  const archer = env.card(723);  // Uruk-hai Archer (Toughness 1, Archery X=1)
  env.S.stage.push(captain, archer);
  assert.equal(env.totalArchery(), 1, 'Total Archery counts Uruk-hai Archer (Archery X = 1 in Solo)');
  runGen(env.damage(captain, 2));
  assert.equal(captain.d, 0, 'Toughness 2 absorbs 2-damage hit completely');
  runGen(env.damage(captain, 4));
  assert.equal(captain.d, 2, 'Toughness 2 reduces 4 damage to 2 damage');

  // Stage 2 -> Stage 3 -> progress mills Frodo's Choice (#721) -> advances to Stage 4 (#720)!
  env.S.stage = env.S.stage.filter(c => c.i !== 728);
  runGen(env.progress(12)); // completes Stage 1 (714) -> Stage 2 (715), sets Frodo aside without losing!
  assert.equal(env.S.q, 715, 'Advanced to Stage 2: The Company Divided');
  assert.equal(env.S.ringSetAside, true, 'Frodo set aside safely during Stage 2');
  env.S.q = 716;
  env.S.enc = [env.card(724), env.card(721)]; // Frodo's Choice is 2nd card
  runGen(env.progress(3)); // mills encounter deck -> hits Frodo's Choice!
  assert.equal(env.S.q, 720, "Discarding Frodo's Choice advances to Stage 4: The Ring-bearer Sets Out!");
  assert.ok(env.ringBearer() && env.ringBearer().a.some(env.by(721)), "Frodo returned with Frodo's Choice attached");
  env.S.stage = env.S.stage.filter(c => c.i !== 726); // clear Parth Galen
  const win19 = runGen(env.progress(16));
  assert.equal(win19.value?.win, true, 'Completing Stage 4 after Parth Galen wins Breaking of the Fellowship!');
}

// ============================================================================
// 5. Full 6-Chapter Saga Campaign (`fellowship6`: sc = 14 -> 19) + Free Rivendell Swap
// ============================================================================
{
  let camp = env.freshCamp([580, 581, 583], 'saga-test-1', false, 'fellowship6');
  assert.equal(env.campStartSc(camp), 14);
  assert.equal(env.campLastSc(camp), 19);

  let cfg = env.setupRoster({ party: [580, 581, 583], build: 'preset', sc: 14, easy: true, detail: false, seed: 501, camp });
  let rest = null;

  for (let sc = 14; sc <= 19; sc++) {
    env.init(cfg);
    // Run opening setup prompts (choose Title Boon at sc=16, Artifact Boon at sc=17, Galadriel's Gift at sc=19)
    runGen(env.setup(), () => 0, 30);
    env.S.end = { win: true, msg: 'Bab Saga menang' };
    if (sc < 19) {
      rest = env.conclude();
      assert.equal(rest.sc, sc + 1, `Campaign advances from sc=${sc} to ${sc + 1}`);
      if (sc + 1 === 17) {
        // At Rivendell (sc=17), swapping multiple heroes incurs ZERO threat penalty!
        assert.equal(env.isAngmarFreeSwap(rest.camp, 17), true, 'Rivendell (sc=17) grants free hero swap');
        env.chooseMember(rest, 1, 0); // swap Merry -> Aragorn
        env.chooseMember(rest, 2, 10); // swap Pippin -> Glorfindel
        assert.equal(env.penaltyFor(rest), 0, 'Zero threat penalty for multiple voluntary swaps at Rivendell!');
        rest.list = env.buildDeck(rest.ids, 17, 'auto');
      }
      cfg = env.nextConfig(rest, 600 + sc);
    } else {
      const finalRest = env.conclude();
      assert.equal(finalRest.camp.completed, true, '6-Chapter Fellowship Saga campaign marked completed after sc=19!');
      assert.equal(finalRest.camp.log.length, 6, 'All 6 Saga chapters logged');
    }
  }
}

// ============================================================================
// 6. Headless V2 5-Layer Projection Parity on MEC109 Cards
// ============================================================================
{
  const cfg = env.setupRoster({ party: [580, 581, 583], build: 'preset', sc: 17, easy: false, detail: false, seed: 99 });
  env.init(cfg);
  const frodo = env.ringBearer();
  const merry = env.S.team.find(env.by(581));
  const bill = env.card(585);
  env.S.team.push(bill);
  frodo.a.push(env.card(602), env.card(684)); // Fellowship of the Ring (+1 WP all heroes) + Mithril Shirt (+1 DEF, +1 HP)
  merry.a.push(env.card(642), env.card(683)); // Valiant Warrior (+1 ATK, Warrior trait) + Sting (+1/+1/+1)
  const watcher = env.card(668);
  env.S.stage.push(watcher);

  const proj = EngineV2.projectLiveTableToV2(env.S, { dataset: data });
  assert.ok(proj, 'V2 projection succeeds on MEC109 Saga table');

  const effFrodo = EngineV2.inspectLiveCardV2(env.S, frodo, { dataset: data });
  assert.equal(effFrodo.willpower, env.wp(frodo), 'V2 Frodo WP (+1 Fellowship of the Ring) matches V1');
  assert.equal(effFrodo.defense, env.def(frodo), 'V2 Frodo DEF (+1 Mithril Shirt) matches V1');
  assert.equal(effFrodo.hitPoints, env.hp(frodo), 'V2 Frodo HP (+1 Bill +1 Mithril Shirt = 4) matches V1');

  const effMerry = EngineV2.inspectLiveCardV2(env.S, merry, { dataset: data });
  assert.ok(effMerry.traits.includes('Warrior'), 'V2 Valiant Warrior grants Warrior trait at Layer 2');
  assert.equal(effMerry.attack, env.atk(merry), 'V2 Merry ATK (4 Hobbits + Valiant Warrior + Sting = 6) matches V1');

  const effBill = EngineV2.inspectLiveCardV2(env.S, bill, { dataset: data });
  assert.ok(effBill.restrictions.has('CANNOT_HAVE_ATTACHMENTS'), 'V2 Bill the Pony has CANNOT_HAVE_ATTACHMENTS');

  const effWatcher = EngineV2.inspectLiveCardV2(env.S, watcher, { dataset: data });
  assert.ok(effWatcher.virtualEngagedSeats.has(0), 'V2 Watcher in the Water is virtually engaged with Seat 0');
}

// ============================================================================
// 7. Expansion Toggle ON/OFF for MEC109
// ============================================================================
{
  const store = {};
  const noop = () => {};
  const bState = { sc: 18, campMode: 'fellowship6', ids: [0, 1, 6] };
  const cLobby = { sc: 18, campaign: true, campMode: 'fellowship6', seats: [{ ids: [0, 1, 6], auto: false }] };
  const exp = new Function(
    'paths', 'localStorage', 'window', 'document', 'buildState', 'lobby',
    'main8', 'hubControls', 'action', 'showSetup', 'renderLobby', 'app', 'btn', 'icon', 'popup', 'attr', 'C', 'scenarios', 'trios',
    expSrc + '\nreturn ExpansionPack;'
  )(
    {}, { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, {}, { addEventListener: noop },
    bState, cLobby, noop, () => '', noop, noop, noop, { querySelector: () => null }, () => '', () => '', noop, s => String(s), C, scenarios, [[0, 1, 2]]
  );
  assert.equal(exp.isEnabled('mec109'), true, 'MEC109 enabled by default');
  exp.toggle('mec109');
  assert.equal(exp.isEnabled('mec109'), false, 'MEC109 can be toggled OFF');
  assert.equal(bState.sc, 0, 'Disabling MEC109 resets Solo sc from 18 to 0');
  assert.equal(bState.campMode, 'core', 'Disabling MEC109 falls back fellowship6 campMode to core');
  assert.equal(cLobby.sc, 0, 'Disabling MEC109 resets Co-op lobby sc from 18 to 0');
}

console.log('Lulus · MEC109 The Fellowship of the Ring Saga (175 kartu, 2 Dek Starter, 6 skenario Solo & Co-op 2P, Kampanye Saga 6 Bab, V2 5-Layer, & Toggle Ekspansi)!');
