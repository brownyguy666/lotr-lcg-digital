'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const { loadDataset, readEngineSource, readBundleHtml } = require('../harness.cjs');
const data = loadDataset();
const engineSrc = readEngineSource();
const env = new Function('data', engineSrc + `
  return {
    C, scenarios, game, coop, init, setup, card, by, pull,
    freshCamp, conclude, nextConfig, extendCampaignTo5, chooseMember, eligible, penaltyFor,
    setupRoster, buildDeck, deckStatus, trios, match, ability, use, leave,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, coop } = env;

function runGen(gen, decide = () => 0, maxSteps = 200) {
  let r = gen.next(), steps = 0;
  while (!r.done && steps++ < maxSteps) {
    const k = decide(r.value, steps);
    if (k === 'STOP') return r.value;
    r = gen.next(k);
  }
  return r.value;
}

// ============================================================================
// 1. FULL 5-CHAPTER SOLO MIRKWOOD PATHS CAMPAIGN (sc=0 -> 1 -> 2 -> 3 -> 4)
//    Verifies full official carryover: fallen heroes, penalty, Mendor,
//    Mendor's Support, Core Burden (135/136), Valor (133), Scarred (137),
//    Adaptation Boon (182-185 + 1x/campaign used flag), Stalking Goblin (179),
//    Guilty Conscience (181), No Time to Waste! (186), Shiny Distraction (180),
//    and Ranger Sense (187) reward!
// ============================================================================
{
  const camp0 = env.freshCamp([0, 1, 6], 'mw5-solo', false, 'mirkwood5'); // Aragorn, Theodred, Eowyn
  const cfg0 = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 0, easy: true, seed: 500, camp: camp0 });
  env.init(cfg0);
  runGen(env.setup(), () => 0);
  assert.ok(env.S.team.some(env.by(131)), 'Ch1: Mendor enters play');

  // Eowyn (6) falls in Chapter 1, win via Beorn's Path (121 -> Ungoliant's Swarm 135)
  const eowyn = env.S.team.find(env.by(6));
  env.pull(env.S.team, eowyn);
  env.S.dead.push(eowyn);
  env.S.q = 121;
  env.S.end = { win: true, msg: 'Menang Bab 1' };
  const rest1 = env.conclude(env.S);
  assert.equal(rest1.sc, 1);
  assert.equal(rest1.camp.burden, 135, 'Ch1: Ungoliant Swarm (135) added to Campaign Pool');
  assert.equal(rest1.camp.support, true, 'Ch1: Mendor Support (132) added to Campaign Pool');
  assert.deepEqual(rest1.camp.fallen, [6], 'Ch1: Eowyn recorded as fallen');
  assert.equal(rest1.ids[2], null, 'Ch1: Fallen Eowyn slot must be replaced');

  // Replace fallen Eowyn with Beregond (266 -> MEC105 hero works in Mirkwood5!) => +1 threat penalty
  assert.ok(env.eligible(rest1, 2).includes(266), 'Ch1->2: MEC105 Beregond eligible as replacement');
  assert.ok(!env.eligible(rest1, 2).includes(6), 'Ch1->2: Fallen Eowyn blocked from selection');
  env.chooseMember(rest1, 2, 266);
  assert.equal(env.penaltyFor(rest1), 1, 'Ch1->2: +1 threat penalty for replacing fallen hero');

  // Chapter 2 (Journey Along the Anduin): attach Valor (133) to Aragorn & Scarred (137) to Theodred
  const cfg1 = env.nextConfig(rest1, 501);
  env.init(cfg1);
  runGen(env.setup(), () => 0);
  assert.ok(env.S.enc.some(env.by(135)), 'Ch2: Core Burden (135) in encounter deck');
  assert.ok(env.S.deck.concat(env.S.hand).some(env.by(132)), 'Ch2: Mendor Support (132) in player deck');
  assert.equal(env.S.threat, C[0].threat_cost + C[1].threat_cost + C[266].threat_cost + 1, 'Ch2: +1 penalty applied');
  const aragorn2 = env.S.team.find(env.by(0));
  const theodred2 = env.S.team.find(env.by(1));
  aragorn2.a.push(env.card(133)); // Valor
  theodred2.a.push(env.card(137)); // Scarred
  theodred2.d = 3; // Most damaged -> Prisoner in Ch3
  env.S.end = { win: true, msg: 'Menang Bab 2' };
  const rest2 = env.conclude(env.S);
  assert.equal(rest2.sc, 2);
  assert.equal(rest2.camp.prison, 1, 'Ch2: Theodred recorded as prisoner');
  assert.deepEqual(rest2.camp.items, [[133, 0], [137, 1]], 'Ch2: Valor on Aragorn, Scarred on Theodred');

  // Chapter 3 (Escape from Dol Guldur): Mendor rescued and survives!
  const cfg2 = env.nextConfig(rest2, 502);
  env.init(cfg2);
  runGen(env.setup(), () => 0);
  assert.equal(env.S.prison.i, 1, 'Ch3: Theodred is prisoner');
  assert.ok(env.S.mendor, 'Ch3: Mendor captured alongside prisoner');
  // Simulate rescuing prisoner & Mendor before winning Ch3
  env.S.team.push(env.S.prison); env.S.prison = null;
  env.S.team.push(env.S.mendor); env.S.mendor = null;
  env.S.end = { win: true, msg: 'Menang Bab 3' };
  const rest3 = env.conclude(env.S);
  assert.equal(rest3.sc, 3, 'Ch3->4: Advances to sc=3 (The Oath) instead of stopping!');
  assert.ok(!rest3.camp.completed, 'Ch3->4: 5-chapter campaign is NOT completed yet');
  assert.equal(rest3.camp.reward, true, 'Ch3->4: Mendor survived Dol Guldur');
  assert.deepEqual(rest3.camp.items, [[133, 0], [137, 1]], 'Ch3->4: Valor & Scarred preserved through Dol Guldur!');
  assert.equal(rest3.camp.burden, 135, 'Ch3->4: Core Burden (135) preserved');
  assert.equal(rest3.camp.support, true, 'Ch3->4: Mendor Support preserved');
  assert.deepEqual(rest3.camp.fallen, [6], 'Ch3->4: Fallen Eowyn still blocked');
  assert.equal(rest3.camp.penalty, 1, 'Ch3->4: +1 penalty preserved');

  // Chapter 4 (The Oath — Part 4 of Mirkwood Paths!)
  const cfg3 = env.nextConfig(rest3, 503);
  env.init(cfg3);
  runGen(env.setup(), () => 0);
  assert.ok(env.S.team.some(env.by(131)), 'Ch4: Mendor enters play in The Oath (survived Dol Guldur)');
  assert.ok(env.S.deck.concat(env.S.hand).some(env.by(132)), 'Ch4: Mendor Support carried into The Oath deck');
  assert.ok(env.S.enc.some(env.by(135)), 'Ch4: Core Burden (135 Ungoliant Swarm) carried into The Oath encounter deck!');
  assert.ok(env.S.enc.some(env.by(179)), 'Ch4: Stalking Goblin (179) shuffled into The Oath encounter deck');
  const aragorn4 = env.S.team.find(env.by(0));
  const theodred4 = env.S.team.find(env.by(1));
  assert.ok(aragorn4.a.some(env.by(133)), 'Ch4: Valor (133) still attached to Aragorn');
  assert.ok(theodred4.a.some(env.by(137)), 'Ch4: Scarred (137) still attached to Theodred');
  const adapt = aragorn4.a.find(a => a.i >= 182 && a.i <= 185);
  assert.ok(adapt, 'Ch4: Adaptation Boon attached to Aragorn');
  assert.equal(env.S.threat, C[0].threat_cost + C[1].threat_cost + C[266].threat_cost + 1, 'Ch4: +1 threat penalty carried over');

  // Mark Adaptation Boon 1x/campaign ability as used, finish at round 6 -> Guilty Conscience (181)
  adapt.campUsed = true;
  env.S.round = 6;
  env.S.end = { win: true, msg: 'Menang Bab 4' };
  const rest4 = env.conclude(env.S);
  assert.equal(rest4.sc, 4, 'Ch4->5: Advances to sc=4 (The Caves of Nibin-Dûm)');
  assert.ok(rest4.camp.burdens.includes(179), 'Ch4->5: Stalking Goblin (179) recorded in Campaign Pool burdens!');
  assert.ok(rest4.camp.burdens.includes(181), 'Ch4->5: Guilty Conscience (181) added for round >= 6');
  assert.ok(rest4.camp.usedBoons.includes(adapt.i), 'Ch4->5: Adaptation Boon 1x/campaign usage persisted');
  assert.ok(rest4.camp.items.some(([id, h]) => id === 133 && h === 0), 'Ch4->5: Valor still on Aragorn');
  assert.ok(rest4.camp.items.some(([id, h]) => id === 137 && h === 1), 'Ch4->5: Scarred still on Theodred');
  assert.ok(rest4.camp.items.some(([id, h]) => id === adapt.i && h === 0), 'Ch4->5: Adaptation Boon saved on Aragorn');

  // Chapter 5 (The Caves of Nibin-dûm — Part 5 of Mirkwood Paths!)
  const cfg4 = env.nextConfig(rest4, 504);
  env.init(cfg4);
  runGen(env.setup(), () => 0);
  assert.ok(env.S.team.some(env.by(131)), 'Ch5: Mendor still accompanies fellowship');
  assert.ok(env.S.deck.concat(env.S.hand).some(env.by(132)), 'Ch5: Mendor Support still in deck');
  assert.ok(env.S.hand.some(env.by(186)), 'Ch5: No Time to Waste! added to opening hand');
  assert.ok(env.S.enc.some(env.by(135)), 'Ch5: Core Burden (135) STILL in Ch5 encounter deck!');
  assert.ok(env.S.enc.some(env.by(179)), 'Ch5: Stalking Goblin (179) STILL in Ch5 encounter deck!');
  assert.ok(env.S.enc.some(env.by(180)), 'Ch5: Shiny Distraction (180) shuffled into Ch5 encounter deck');
  assert.ok(env.S.enc.some(env.by(181)), 'Ch5: Guilty Conscience (181) in Ch5 encounter deck');
  const aragorn5 = env.S.team.find(env.by(0));
  const theodred5 = env.S.team.find(env.by(1));
  assert.ok(aragorn5.a.some(env.by(133)), 'Ch5: Valor attached to Aragorn');
  assert.ok(theodred5.a.some(env.by(137)), 'Ch5: Scarred attached to Theodred');
  const adapt5 = aragorn5.a.find(env.by(adapt.i));
  assert.ok(adapt5 && adapt5.campUsed === true, 'Ch5: Adaptation Boon attached with 1x/campaign already used!');

  // Mendor leaving play in Ch5 does NOT lose the game!
  const mendor5 = env.S.team.find(env.by(131));
  runGen(env.leave(mendor5, 'dead'), () => 0);
  assert.equal(env.S.end, undefined, 'Ch5: Mendor leaving play in Dark of Mirkwood does NOT lose campaign');
  assert.equal(env.S.mendorRemoved, true, 'Ch5: Mendor removal recorded');

  // Win Ch5 with threat < 40 -> Ranger Sense (187) earned!
  env.S.threat = 36;
  env.S.end = { win: true, msg: 'Menang Bab 5' };
  const fin = env.conclude(env.S);
  assert.equal(fin.camp.completed, true, 'Ch5: 5-chapter campaign completed!');
  assert.equal(fin.camp.log.length, 5, 'Ch5: All 5 chapters recorded in Campaign Log');
  assert.ok(fin.camp.boons.includes(187), 'Ch5: Ranger Sense (187) added to Campaign Pool');
  assert.equal(fin.camp.rangerReward, true, 'Ch5: Ranger Sense unlocked for next campaign');
  assert.equal(fin.camp.mendorLost, true, 'Ch5: Mendor loss recorded');
}

// ============================================================================
// 2. UPGRADE EXISTING COMPLETED 3-CHAPTER CORE CAMPAIGN -> BAB 4 & 5
// ============================================================================
{
  const campCore = env.freshCamp([0, 1, 2], 'core-upgrade', false, 'core');
  // Simulate completed Core chapters 0, 1, 2 with Valor + Lingering Venom (136) + Mendor alive
  campCore.support = true;
  campCore.burden = 136;
  campCore.items = [[133, 0]];
  campCore.prison = 2;
  campCore.log = [
    { sc: 0, round: 4, threat: 33, points: 60, dead: [], gained: [132, 136], heroes: [0, 1, 2], penalty: 0, stage: 120, injuries: [], cards: 50, attempt: 1 },
    { sc: 1, round: 5, threat: 35, points: 70, dead: [], gained: [133], heroes: [0, 1, 2], penalty: 0, stage: 124, injuries: [], cards: 50, attempt: 1 }
  ];
  const cfg2 = env.setupRoster({ party: [0, 1, 2], build: 'auto', sc: 2, easy: true, seed: 602, camp: campCore });
  env.init(cfg2);
  runGen(env.setup(), () => 0);
  // Rescue prisoner & Mendor
  env.S.team.push(env.S.prison); env.S.prison = null;
  env.S.team.push(env.S.mendor); env.S.mendor = null;
  env.S.end = { win: true, msg: 'Menang Core Bab 3' };
  const completedCore = env.conclude(env.S);
  assert.equal(completedCore.camp.mode, 'core');
  assert.equal(completedCore.camp.completed, true, 'Core 3-chapter campaign initially marked completed');

  // Now upgrade completed Core campaign to 5-chapter Mirkwood Paths!
  env.extendCampaignTo5(completedCore);
  assert.equal(completedCore.camp.mode, 'mirkwood5', 'Upgraded mode to mirkwood5');
  assert.ok(!completedCore.camp.completed, 'Completed flag cleared for Bab 4-5');
  assert.equal(completedCore.sc, 3, 'Next chapter is sc=3 (The Oath)');
  const cfg3 = env.nextConfig(completedCore, 603);
  env.init(cfg3);
  runGen(env.setup(), () => 0);
  assert.ok(env.S.enc.some(env.by(136)), 'Upgraded Core campaign carries Lingering Venom (136) into The Oath');
  assert.ok(env.S.team.find(env.by(0)).a.some(env.by(133)), 'Upgraded Core campaign carries Valor (133) on Aragorn into The Oath');
  assert.ok(env.S.team.some(env.by(131)), 'Upgraded Core campaign carries surviving Mendor into The Oath');
}

// ============================================================================
// 3. CO-OP 2-PLAYER 5-CHAPTER CAMPAIGN CARRYOVER (sc=0 -> sc=4)
// ============================================================================
{
  const seats = [
    { ids: [0, 1, 6], list: env.buildDeck([0, 1, 6], 0), support: true },
    { ids: [3, 4, 5], list: env.buildDeck([3, 4, 5], 0), support: true }
  ];
  let camp = { log: [], fallen: [], items: [], burdens: [], boons: [], usedBoons: [], support: false, penalty: 0, mode: 'mirkwood5' };
  for (const sc of [0, 1, 2, 3, 4]) {
    const cfg = { seats: structuredClone(seats), first: 0, sc, easy: true, detail: false, seed: 700 + sc, camp };
    const gen = coop.game(cfg);
    let r = gen.next();
    for (let k = 0; k < 20 && !r.done && env.S.setting; k++) r = gen.next(0);
    if (sc === 0) {
      env.S.q = 120; // Don't Leave the Path -> Lingering Venom (136)
    } else if (sc === 1) {
      assert.ok(env.S.enc.some(env.by(136)), 'Co-op Ch2 has Core Burden 136');
      env.S.team.find(env.by(0)).a.push(env.card(133)); // Valor on Aragorn
    } else if (sc === 2) {
      env.S.team.push(env.S.prison); env.S.prison = null;
      env.S.team.push(env.S.mendor); env.S.mendor = null;
    } else if (sc === 3) {
      assert.ok(env.S.team.some(env.by(131)), 'Co-op Ch4 has surviving Mendor');
      assert.ok(env.S.players[0].deck.concat(env.S.players[0].hand).some(env.by(132)), 'Co-op Ch4 P1 has Mendor Support');
      assert.ok(env.S.players[1].deck.concat(env.S.players[1].hand).some(env.by(132)), 'Co-op Ch4 P2 has Mendor Support');
      assert.ok(env.S.enc.some(env.by(136)), 'Co-op Ch4 has Core Burden 136');
      assert.ok(env.S.enc.some(env.by(179)), 'Co-op Ch4 has Stalking Goblin 179');
      assert.ok(env.S.team.find(env.by(0)).a.some(env.by(133)), 'Co-op Ch4 has Valor 133 on Aragorn');
      const adapts = env.S.team.flatMap(h => h.a.filter(a => a.i >= 182 && a.i <= 185));
      assert.equal(adapts.length, 2, 'Co-op Ch4 attached 2 distinct Adaptation Boons (1 per player)');
      env.S.round = 6; // -> Guilty Conscience (181)
    } else if (sc === 4) {
      assert.ok(env.S.team.some(env.by(131)), 'Co-op Ch5 has Mendor');
      assert.ok(env.S.enc.some(env.by(136)), 'Co-op Ch5 has Core Burden 136');
      assert.ok(env.S.enc.some(env.by(179)), 'Co-op Ch5 has Stalking Goblin 179');
      assert.ok(env.S.enc.some(env.by(180)), 'Co-op Ch5 has Shiny Distraction 180');
      assert.ok(env.S.enc.some(env.by(181)), 'Co-op Ch5 has Guilty Conscience 181');
      assert.ok(env.S.players[0].hand.some(env.by(186)), 'Co-op Ch5 P1 has No Time to Waste!');
      assert.ok(env.S.players[1].hand.some(env.by(186)), 'Co-op Ch5 P2 has No Time to Waste!');
      assert.ok(env.S.team.find(env.by(0)).a.some(env.by(133)), 'Co-op Ch5 still has Valor 133');
      const adapts = env.S.team.flatMap(h => h.a.filter(a => a.i >= 182 && a.i <= 185));
      assert.equal(adapts.length, 2, 'Co-op Ch5 still has both Adaptation Boons');
      env.S.players[0].threat = 35;
      env.S.players[1].threat = 38;
    }
    env.S.end = { win: true, msg: 'Menang Co-op Bab ' + (sc + 1) };
    camp = coop.summary();
  }
  assert.equal(camp.completed, true, 'Co-op 5-chapter campaign completed');
  assert.equal(camp.log.length, 5, 'Co-op 5 chapters logged');
  assert.ok(camp.boons.includes(187) && camp.rangerReward, 'Co-op Ch5 grants Ranger Sense reward');
}

// ============================================================================
// 4. NEXT-CAMPAIGN RANGER SENSE LEGACY CARRYOVER
// ============================================================================
{
  const nextCamp = env.freshCamp([0, 1, 2], 'next-camp', true, 'mirkwood5', true);
  const cfg = env.setupRoster({ party: [0, 1, 2], build: 'auto', sc: 0, easy: true, seed: 800, camp: nextCamp });
  env.init(cfg);
  const fullDeck = env.S.deck.concat(env.S.hand);
  assert.ok(fullDeck.some(env.by(132)), 'Next campaign starts with legacy Mendor Support (132)');
  assert.ok(fullDeck.some(env.by(187)), 'Next campaign starts with legacy Ranger Sense (187)');
}

console.log('Lulus · Kampanye Mirkwood Paths 5 Bab (Solo, Kooperatif 2P, Upgrade Core 3→5 Bab, Boon/Burden/Hero/Legacy Carryover)');
