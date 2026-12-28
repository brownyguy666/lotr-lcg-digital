'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

// Load engine directly with cards.json for deterministic rule testing
const data = JSON.parse(fs.readFileSync(__dirname + '/cards.json', 'utf8'));
const engineSrc = fs.readFileSync(__dirname + '/engine.js', 'utf8');
const env = new Function('data', engineSrc + `
  return {
    C, scenarios, game, coop, init, setup, card, by, pull,
    freshCamp, conclude, nextConfig, setupRoster, buildDeck, deckStatus, trios,
    stageNum, match, risk, atk, def, goal, encCost, noAttach, immuneDamage, cancelBlocked, caveTorch,
    progress, damage, engage, reveal, travel, combat, ability, use, abilities, targets, refresh, check,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, scenarios, coop } = env;

// 1. Cards & Encounter Deck Metadata Verification
assert.ok(C.length >= 190, 'cards.json must have at least 190 entries (138 Core + Orc Guard + 51 MEC102)');
assert.equal(C[138].name, 'Orc Guard');
assert.equal(C[139].name, 'After the Raid');
assert.equal(C[145].name, 'Oathkeepers');
assert.equal(C[157].name, 'Goblin Troop');
assert.equal(C[165].name, 'Goblin Chieftain');
assert.equal(C[166].name, 'Cracked Pillar');
assert.equal(C[167].name, 'Cave Torch');
assert.equal(C[189].name, 'The Caves of Nibin-Dûm');
assert.deepEqual(scenarios.slice(3, 5), ['The Oath', 'The Caves of Nibin-Dûm']);

// Helper to drive a generator until done or predicate
function runGen(gen, decide = () => 0, maxSteps = 200) {
  let r = gen.next(), steps = 0;
  while (!r.done && steps++ < maxSteps) {
    const k = decide(r.value, env.S);
    r = gen.next(k);
  }
  return r;
}

// 2. Solo sc=3 (The Oath) Mechanics
{
  const cfg = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 3, easy: false, detail: false, seed: 42 });
  env.init(cfg);
  const S = env.S;
  assert.equal(S.q, 139, 'The Oath starts on 1A After the Raid');
  assert.equal(S.stage.length, 1, 'Starts with 1 The Eaves of Mirkwood in staging');
  assert.equal(S.stage[0].i, 148);
  assert(S.aside.some(env.by(157)), 'Goblin Troop is set aside');
  assert.equal(S.enc.length, 31, '33 Normal cards minus 1 Eaves minus 1 Goblin Troop = 31');

  // The Eaves of Mirkwood active blocks cancellation
  S.loc = S.stage.pop();
  assert.equal(env.cancelBlocked(), true, 'The Eaves of Mirkwood active blocks encounter cancellation');
  S.loc = null;
  assert.equal(env.cancelBlocked(), false);

  // Tangled Grove (149) dynamic Threat X = count of locations in staging
  const grove = env.card(149);
  const gate = env.card(150);
  S.stage.push(grove, gate);
  assert.equal(env.risk(grove), 2, 'Tangled Grove Threat = 2 when 2 locations in staging');
  S.stage.push(env.card(151));
  assert.equal(env.risk(grove), 3, 'Tangled Grove Threat = 3 when 3 locations in staging');

  // Spiders of Mirkwood (146) +1 ATK per exhausted character
  const spider = env.card(146);
  S.fight.push(spider);
  assert.equal(env.atk(spider), 2, 'Base ATK = 2 with 0 exhausted chars');
  S.team[0].t = true; S.team[1].t = true;
  assert.equal(env.atk(spider), 4, 'Spiders of Mirkwood gets +2 ATK with 2 exhausted chars');
  S.team[0].t = false; S.team[1].t = false;

  // Goblin Troop (157) cannot have attachments & buffs other engaged Goblins +1/+1
  const troop = env.card(157);
  const runners = env.card(159);
  S.fight.push(troop, runners);
  assert.equal(env.noAttach(troop), true, 'Goblin Troop cannot have attachments');
  assert(!env.targets(env.card(32)).includes(troop), 'Forest Snare cannot target Goblin Troop');
  assert.equal(env.atk(runners), 4, 'Goblin Runners 3+1=4 ATK with Goblin Troop engaged');
  assert.equal(env.def(runners), 2, 'Goblin Runners 1+1=2 DEF with Goblin Troop engaged');
  assert.equal(env.atk(troop), 5, 'Goblin Troop does not buff itself');

  // Stage 1 -> Stage 2 -> Stage 3 -> Win
  S.setting = false;
  S.stage = []; S.fight = [];
  runGen(env.progress(9), () => 0);
  assert.equal(S.q, 140, 'Advanced to Stage 2 Mirkwood Forest');

  // Cannot complete Stage 2 without Goblin Trail (152) in victory display
  runGen(env.progress(12), () => 0);
  assert.equal(S.q, 140, 'Stage 2 blocked until Goblin Trail is in victory display');
  const trail = env.card(152);
  S.loc = trail;
  runGen(env.progress(6), () => 0); // explores Goblin Trail (+6 progress response accepted)
  assert(S.victory.some(env.by(152)), 'Goblin Trail moved to victory display');
  assert.equal(S.q, 141, 'Advanced to Stage 3 The Rearguard');
  assert(S.stage.some(env.by(157)), 'Goblin Troop entered staging on Stage 3');

  // Stage 3 blocked while Goblin Troop is in play; defeating it + 6 progress wins
  runGen(env.progress(6), () => 0);
  assert(!S.end, 'Cannot win Stage 3 while Goblin Troop is alive');
  const boss = S.stage.find(env.by(157));
  try {
    runGen(env.damage(boss, 6), () => 0);
  } catch (e) {
    if (!e || e !== S.end) throw e;
  }
  assert.equal(S.end?.win, true, 'Defeating Goblin Troop with 6 progress wins The Oath');
}

// 3. Solo sc=4 (The Caves of Nibin-Dûm) Mechanics
{
  const cfg = env.setupRoster({ party: [0, 4, 6], build: 'auto', sc: 4, easy: false, detail: false, seed: 77 });
  env.init(cfg);
  const S = env.S;
  assert.equal(S.q, 142, 'Starts on 1A The Dark of Nibin-Dûm');
  assert(S.aside.some(env.by(165)) && S.aside.some(env.by(166)) && S.aside.some(env.by(167)), 'Chieftain, Pillar, Cave Torch set aside');

  // Run setup (keep hand, attach Cave Torch to hero 0, pick 1 location to staging)
  runGen(env.setup(), () => 0);
  const ct = env.caveTorch();
  assert(ct && S.team[0].a.includes(ct), 'Cave Torch attached to chosen hero');
  assert.equal(S.stage.filter(c => c.type === 'Location').length, 1, '1 location added to staging during setup');

  // Branching Paths (172) buffs Dark locations +1 Threat; Collapsed Mine (173) caps quest progress at 4/round
  const bp = env.card(172);
  const mine = env.card(173);
  S.stage = [bp, mine];
  assert.equal(env.risk(bp), 2, 'Branching Paths (1) + 1 Dark aura = 2');
  assert.equal(env.risk(mine), 3, 'Collapsed Mine (2) + 1 Dark aura = 3');

  // Cave Torch Action puts 3 progress on a Dark location + discards top enc (if enemy -> staging)
  const fakeFoe = env.card(159);
  S.enc.unshift(fakeFoe);
  runGen(env.ability(ct), (p) => {
    const idx = p.opts.findIndex(o => o.c === mine);
    return idx >= 0 ? idx : 0;
  });
  assert.equal(ct.t, true, 'Cave Torch exhausted after action');
  assert.equal(mine.p, 3, 'Collapsed Mine received 3 progress from Cave Torch');
  assert(S.stage.includes(fakeFoe), 'Cave Torch Forced added discarded Enemy to staging area');

  // Collapsed Mine caps quest progress to 4 per round
  runGen(env.progress(7), () => 0);
  assert.equal(S.progress, 4, 'Collapsed Mine capped quest progress at 4 this round');
  S.stage = []; S.qProgRound = 0;

  // Advance Stage 1 -> Stage 2 (Surprise Attack)
  runGen(env.progress(4), () => 0);
  assert.equal(S.q, 143, 'Advanced to Stage 2 Surprise Attack');
  const chieftain = S.stage.find(env.by(165));
  assert(chieftain, 'Goblin Chieftain entered staging on Stage 2');
  assert.equal(env.stageNum(), 2);
  assert.equal(env.risk(chieftain), 2, 'Goblin Chieftain Threat = 2 on Stage 2');
  assert.equal(env.atk(chieftain), 2, 'Goblin Chieftain ATK = 2 on Stage 2');
  assert.equal(env.def(chieftain), 2, 'Goblin Chieftain DEF = 2 on Stage 2');
  assert.equal(env.encCost(chieftain), 0, 'Stage 2 sets all enemy engagement cost to 0');
  assert.equal(env.goal(), 4 * S.stage.filter(c => c.type === 'Enemy').length, 'Stage 2 QP = 4 * enemies');
  assert.equal(env.immuneDamage(chieftain), true, 'Goblin Chieftain immune to damage on Stage 2');
  runGen(env.damage(chieftain, 5), () => 0);
  assert.equal(chieftain.d, 0, 'Goblin Chieftain took 0 damage while immune');

  // Advance Stage 2 -> Stage 3 (The Chasm)
  runGen(env.progress(env.goal()), () => 0);
  assert.equal(S.q, 144, 'Advanced to Stage 3 The Chasm');
  assert(S.aside.some(env.by(165)), 'Goblin Chieftain returned to set-aside on Stage 3');
  const pillar = S.stage.find(env.by(166));
  assert(pillar, 'Cracked Pillar added to staging on Stage 3');

  // Cracked Pillar: no progress in staging, attackable in Combat (DEF = 2), Travel removes 4 damage
  runGen(env.progress(2, pillar), () => 0);
  assert.equal(pillar.p, 0, 'Cracked Pillar cannot receive progress while in staging');
  assert.equal(env.def(pillar), 2, 'Cracked Pillar uses Threat 2 as Defense');
  runGen(env.damage(pillar, 4), () => 0);
  assert.equal(pillar.d, 4, 'Cracked Pillar accumulates damage without being destroyed');
  assert(S.stage.includes(pillar), 'Cracked Pillar remains in staging after taking 4 damage');

  // Travel to Cracked Pillar removes 4 damage, exploring it advances directly to Stage 4 Oathkeepers!
  runGen(env.travel(), (p) => {
    const idx = p.opts.findIndex(o => o.c === pillar);
    return idx >= 0 ? idx : 0;
  });
  assert.equal(S.loc, pillar, 'Traveled to Cracked Pillar');
  assert.equal(pillar.d, 0, 'Travel removed 4 damage from Cracked Pillar');
  runGen(env.progress(2), () => 0);
  assert.equal(S.q, 145, 'Exploring Cracked Pillar advanced directly to Stage 4 Oathkeepers');
  const boss4 = S.stage.find(env.by(165));
  assert(boss4, 'Goblin Chieftain returned to staging on Stage 4');
  assert.equal(env.atk(boss4), 4, 'Goblin Chieftain ATK = 4 on Stage 4');
  assert.equal(env.immuneDamage(boss4), true, 'Still immune until Stage 4 has 8 progress');

  runGen(env.progress(8), () => 0);
  assert.equal(env.immuneDamage(boss4), false, 'Goblin Chieftain loses damage immunity at 8 progress');
  assert(!S.end, 'Cannot win until Goblin Chieftain is defeated');
  try {
    runGen(env.damage(boss4, 8), () => 0);
  } catch (e) {
    if (!e || e !== S.end) throw e;
  }
  assert.equal(S.end?.win, true, 'Defeating Goblin Chieftain with 8 progress wins The Caves of Nibin-Dûm');
}

// 4. Mini-Campaign Flow (sc=3 -> sc=4) with Boons & Burdens
{
  const camp = env.freshCamp([0, 1, 6], 'mini-test', false, 'mini');
  const cfg3 = env.setupRoster({ party: [0, 1, 6], build: 'auto', sc: 3, easy: true, detail: false, seed: 101, camp });
  env.init(cfg3);
  runGen(env.setup(), () => 0);
  const S = env.S;
  assert(S.team[0].a.some(a => a.i >= 182 && a.i <= 185), 'Mini-campaign attached an Adaptation Boon to hero');
  assert(env.match(S.team[0], 'Lore'), 'The Fervor of Lore grants Lore icon to Aragorn');
  assert(S.enc.some(env.by(179)), 'Stalking Goblin shuffled into encounter deck');

  // Win sc=3 in round 6 -> triggers Guilty Conscience (181) burden
  S.round = 6;
  S.end = { win: true, msg: 'Menang' };
  const rest = env.conclude(S);
  assert(rest.camp.burdens.includes(181), 'Finishing The Oath in round >= 6 adds Guilty Conscience burden');
  assert.equal(rest.sc, 4, 'Mini-campaign next chapter is sc=4 (The Caves of Nibin-Dûm)');

  const cfg4 = env.nextConfig(rest, 202);
  env.init(cfg4);
  runGen(env.setup(), () => 0);
  const S4 = env.S;
  assert(S4.hand.some(env.by(186)), 'No Time to Waste! added to opening hand in sc=4 campaign');
  assert(S4.enc.some(env.by(180)), 'Shiny Distraction shuffled into sc=4 encounter deck');
  assert(S4.enc.some(env.by(181)), 'Guilty Conscience carried into sc=4 encounter deck');
  S4.threat = 34;
  S4.end = { win: true, msg: 'Menang' };
  const fin = env.conclude(S4);
  assert.equal(fin.camp.completed, true, 'Mini-campaign completed after sc=4');
  assert(fin.camp.boons.includes(187), 'Threat < 40 grants Ranger Sense boon');
}

// 5. 2-Player Cooperative MEC102 (sc=3 & sc=4)
{
  const seats = [
    { ids: [0, 1, 2], list: env.buildDeck([0, 1, 2], 4) },
    { ids: [3, 4, 5], list: env.buildDeck([3, 4, 5], 4) }
  ];
  for (const sc of [3, 4]) {
    const cfg = { seats, first: 0, sc, easy: false, detail: false, seed: 300 + sc };
    const gen = coop.game(cfg);
    let r = gen.next();
    // Complete opening mulligans + setup picks
    for (let i = 0; i < 12 && !r.done && env.S.setting; i++) r = gen.next(0);
    assert.equal(env.S.sc, sc);
    assert(env.S.enc.length > 20, 'Co-op sc=' + sc + ' populated encounter deck properly');
    if (sc === 3) {
      assert(env.S.stage.some(env.by(148)), 'Co-op The Oath starts with The Eaves of Mirkwood in staging');
      assert(env.S.aside.some(env.by(157)), 'Co-op The Oath sets Goblin Troop aside');
    } else {
      assert(env.caveTorch(), 'Co-op Caves of Nibin-Dûm attaches Cave Torch to first player hero');
      assert.equal(env.S.stage.filter(c => c.type === 'Location').length, 2, 'Co-op 2P puts 2 different locations in staging');
    }
  }
}

// 6. UI & Expansion Toggle Integration on Built Bundle
{
  const html = fs.readFileSync(__dirname + '/dist/LOTR-v1.0.html', 'utf8');
  const script = html.split('<script>')[1].split('</script>')[0]
    .replace("landscape($('#world'))", 'void 0')
    .replace('landscape(mini,true)', 'void 0');
  const store = new Map();
  const bn = () => ({ value: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, focus() {}, querySelector: () => null, querySelectorAll: () => [], close() { this.open = false }, showModal() { this.open = true }, toDataURL: () => '' });
  const appEl = bn(), modalEl = bn();
  const doc = { querySelector: s => s === '#app' ? appEl : s === '#modal' ? modalEl : bn(), querySelectorAll: () => [], createElement: bn, addEventListener() {}, body: bn(), documentElement: bn() };
  const ls = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size } };
  const win = { scrollTo() {}, addEventListener() {}, devicePixelRatio: 1, location: { href: 'http://localhost/', search: '', pathname: '/' }, history: { replaceState() {} } };
  const ui = new Function('localStorage', 'document', 'window', 'Math', script + '; return { action, ExpansionPack, app, modal, get S(){return S}, get buildState(){return buildState} }')(ls, doc, win, Math);

  // Default MEC102 enabled -> shows scenarioPack3 & scenarioPack4 in Solo Setup
  assert.equal(ui.ExpansionPack.isEnabled('mec102'), true, 'MEC102 enabled by default now that it is installed');
  ui.action('v8-party-1');
  ui.action('recommended');
  ui.action('forward');
  assert(appEl.innerHTML.includes('scenarioPack3') && appEl.innerHTML.includes('scenarioPack4'), 'Solo setup displays The Oath and Caves of Nibin-Dûm when MEC102 is ON');
  assert(appEl.innerHTML.includes('scenarioCamp5') && appEl.innerHTML.includes('scenarioMini'), 'Solo setup displays 5-Bab & Mini-Kampanye when MEC102 is ON');

  // Toggle MEC102 OFF -> hides them immediately!
  ui.ExpansionPack.toggle('mec102');
  assert.equal(ui.ExpansionPack.isEnabled('mec102'), false);
  assert(!appEl.innerHTML.includes('scenarioPack3'), 'Solo setup hides The Oath when MEC102 is OFF');

  // Toggle MEC102 back ON -> start The Oath standalone directly from UI
  ui.ExpansionPack.toggle('mec102');
  ui.action('scenarioPack3');
  ui.action('forward');
  ui.action('forward');
  assert.equal(ui.S.sc, 3, 'UI launched The Oath (sc=3) cleanly');
  assert.equal(ui.S.campaign, false, 'Standalone The Oath is not campaign mode');
}

console.log('Lulus · MEC102 The Dark of Mirkwood (Solo, Kooperatif 2P, Mini-Kampanye, & Toggle Ekspansi)');
