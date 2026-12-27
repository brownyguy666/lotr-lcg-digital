'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const data = JSON.parse(fs.readFileSync(__dirname + '/cards.json', 'utf8'));
const engineSrc = fs.readFileSync(__dirname + '/engine.js', 'utf8');
const env = new Function('data', engineSrc + `
  return {
    C, scenarios, starterDecks, game, coop, init, setup, card, by, pull,
    presetFor, buildDeck, deckStatus, deckList, verifyDeck, setupRoster,
    trait, match, wp, atk, def, hp, risk, effectiveCost, noExhaustQuest, noExhaustCombat,
    millCard, ability, use, abilities, targets, refresh, heal, damage, progress, engage, reveal,
    combat, quest,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, starterDecks, coop } = env;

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
// 1. Metadata & Official 53-Card Starter Deck Validation
// ============================================================================
assert.ok(C.length >= 302, 'cards.json must have at least 302 entries (Core + MEC102 + MEC103–106)');
assert.ok(starterDecks.length >= 4, 'Must have at least 4 official Starter Decks');
const expectedPacks = [
  ['mec103', 'Dwarves of Durin', [190, 191, 192]],
  ['mec104', 'Elves of Lórien', [218, 219, 220]],
  ['mec105', 'Defenders of Gondor', [246, 247, 248]],
  ['mec106', 'Riders of Rohan', [274, 275, 276]]
];
for (let idx = 0; idx < 4; idx++) {
  const [id, name, heroes] = expectedPacks[idx];
  const sd = starterDecks[idx];
  assert.equal(sd.id, id);
  assert.equal(sd.name, name);
  assert.deepEqual(sd.heroes, heroes);
  assert.equal(sd.list.length, 50, `${name} must have exactly 50 player deck cards`);
  assert.equal(env.presetFor(heroes), 6 + idx, `${name} must resolve to preset ${6 + idx}`);
  const st = env.deckStatus(heroes, sd.list);
  assert.equal(st.ready, true, `${name} must be deckStatus ready`);
  assert.equal(st.starter, true, `${name} must be recognized as official starter`);
  assert.equal(st.outside.length, 0, `${name} must have 0 off-sphere cards`);
  env.verifyDeck(heroes, sd.list);
  assert.deepEqual(env.buildDeck(heroes, 0, 'preset'), sd.list);
  assert.deepEqual(env.buildDeck(heroes, 0, 'auto'), sd.list);
}
// Verify exact hero counts per pack
const heroesByPack = p => C.filter(c => c.type === 'Hero' && c.pack === p);
assert.equal(heroesByPack('mec103').length, 4, 'MEC103 has 4 Heroes');
assert.equal(heroesByPack('mec104').length, 4, 'MEC104 has 4 Heroes');
assert.equal(heroesByPack('mec105').length, 5, 'MEC105 has 5 Heroes');
assert.equal(heroesByPack('mec106').length, 4, 'MEC106 has 4 Heroes');

// Verify Solo full start & turn 1 playability for all 4 official Starter Decks
for (let idx = 0; idx < 4; idx++) {
  const sd = starterDecks[idx];
  const cfg = env.setupRoster({ party: [...sd.heroes], build: 'preset', sc: 0, easy: true, seed: 1000 + idx });
  const g = env.game(cfg);
  let p = g.next().value;
  assert.equal(p.mode, 'start', `${sd.name} starts cleanly`);
  p = g.next(0).value; // keep hand -> Resource -> Planning window
  assert.equal(env.S.team.length, 3);
  assert.equal(env.S.hand.length, 7);
}

// ============================================================================
// 2. MEC103 — Dwarves of Durin Mechanics
// ============================================================================
{
  const cfg = env.setupRoster({ party: [190, 191, 192], build: 'preset', sc: 0, easy: true, seed: 103 });
  env.init(cfg);
  const [dain, ori, bifur] = env.S.team;
  // Dain Ironfoot ready aura (+1 WP, +1 ATK to other Dwarf characters, and Dain himself is Dwarf)
  assert.equal(env.wp(ori), C[191].willpower + 1, 'Ready Dain gives Ori +1 WP');
  assert.equal(env.atk(ori), C[191].attack + 1, 'Ready Dain gives Ori +1 ATK');
  dain.t = true;
  assert.equal(env.wp(ori), C[191].willpower, 'Exhausted Dain removes +1 WP');
  dain.t = false;

  // Bifur action: transfer 1 resource from another hero (Dain) to Bifur
  dain.r = 2; bifur.r = 0;
  env.S.phase = 1;
  runGen(env.ability(bifur), p => {
    const idx = p.opts.findIndex(o => o.c === dain);
    return idx >= 0 ? idx : 0;
  });
  assert.equal(dain.r, 1, 'Bifur took 1 resource from Dain');
  assert.equal(bifur.r, 1, 'Bifur received 1 resource');

  // Narvi's Belt (204): grants chosen sphere icon until end of phase
  const belt = env.card(204);
  dain.a.push(belt);
  assert.equal(env.match(dain, 'Spirit'), false);
  runGen(env.ability(belt), p => {
    const idx = p.opts.findIndex(o => o.label === 'Spirit');
    return idx >= 0 ? idx : 0;
  });
  assert.equal(env.match(dain, 'Spirit'), true, "Narvi's Belt grants Spirit icon");

  // Mining chain: millCard triggers Ered Luin Miner (196 -> enters play!) & Hidden Cache (207 -> +2 resources!)
  const miner = env.card(196);
  const cache = env.card(207);
  env.S.deck.unshift(cache);
  env.S.deck.unshift(miner);
  runGen(env.millCard(env.S.deck.shift()), () => 0); // Mill Ered Luin Miner -> put into play
  assert.ok(env.S.team.includes(miner), 'Milled Ered Luin Miner enters play');
  const resBefore = env.S.team.reduce((s, h) => s + h.r, 0);
  runGen(env.millCard(env.S.deck.shift()), () => 0); // Mill Hidden Cache -> +2 resources
  const resAfter = env.S.team.reduce((s, h) => s + h.r, 0);
  assert.equal(resAfter, resBefore + 2, 'Milled Hidden Cache adds 2 resources');

  // Ori extra draw when controlling 5+ Dwarf characters
  const extraDwarf = env.card(199); // Longbeard Elder
  env.S.team.push(extraDwarf);
  assert.ok(env.S.team.filter(c => env.trait(c, 'Dwarf')).length >= 5, '5+ Dwarves in play');

  // Nori (211): playing a Dwarf ally from hand reduces threat by 1
  const nori = env.card(211);
  env.S.team.push(nori);
  const thrBefore = env.S.threat;
  const dwAlly = env.card(213); // Fili (3 cost Leadership)
  env.S.hand.push(dwAlly);
  dain.r = 5;
  runGen(env.use(dwAlly), () => 0);
  assert.equal(env.S.threat, thrBefore - 1, 'Nori reduces threat by 1 when Dwarf enters from hand');

  // King Under the Mountain (202): exhaust to look at top 2, keep 1, discard 1
  const kotm = env.card(202);
  dain.a.push(kotm);
  const handBefore = env.S.hand.length;
  runGen(env.ability(kotm), () => 0);
  assert.equal(kotm.t, true, 'King Under the Mountain exhausts');
  assert.equal(env.S.hand.length, handBefore + 1, 'King Under the Mountain adds 1 card to hand');
}

// ============================================================================
// 3. MEC104 — Elves of Lórien Mechanics
// ============================================================================
{
  const cfg = env.setupRoster({ party: [218, 219, 220], build: 'preset', sc: 0, easy: true, seed: 104 });
  env.init(cfg);
  const [celeborn, galadriel, haldir] = env.S.team;
  // Galadriel action: draw 1, -1 threat
  const h0 = env.S.hand.length, t0 = env.S.threat;
  env.S.phase = 1;
  runGen(env.ability(galadriel), () => 0);
  assert.equal(galadriel.t, true);
  assert.equal(env.S.hand.length, h0 + 1, 'Galadriel draws 1 card');
  assert.equal(env.S.threat, t0 - 1, 'Galadriel reduces threat by 1');

  // Nenya (231) gives Galadriel Lore icon
  const nenya = env.card(231);
  galadriel.a.push(nenya);
  assert.equal(env.match(galadriel, 'Lore'), true, 'Nenya gives Galadriel Lore icon');

  // Playing a Silvan ally: Celeborn gives +1/+1/+1 until end of round, Galadriel makes it not exhaust to quest
  const silvan = env.card(229); // Silvan Tracker (3 Lore)
  env.S.hand.push(silvan);
  haldir.r = 4;
  runGen(env.use(silvan), () => 0);
  assert.equal(silvan.roundW, 1, 'Celeborn grants +1 WP to entering Silvan ally');
  assert.equal(silvan.roundX, 1, 'Celeborn grants +1 ATK to entering Silvan ally');
  assert.equal(silvan.roundF, 1, 'Celeborn grants +1 DEF to entering Silvan ally');
  assert.equal(env.noExhaustQuest(silvan), true, 'Galadriel prevents new ally from exhausting to quest');

  // Silvan Tracker heals 1 damage from Silvan characters that ready during Refresh
  silvan.d = 1; silvan.t = true;
  celeborn.d = 1; celeborn.t = true;
  runGen(env.refresh(), () => 0);
  assert.equal(silvan.d, 0, 'Silvan Tracker healed itself during Refresh');
  assert.equal(celeborn.d, 0, 'Silvan Tracker healed Celeborn during Refresh');

  // Elrond (245): pays for Spirit/Leadership/Tactics allies + adds +1 extra heal
  const elrond = env.card(245);
  env.S.team.push(elrond);
  const tacticsAlly = env.card(42); // Gondorian Spearman (Tactics Ally)
  assert.equal(env.match(elrond, tacticsAlly.sphere, tacticsAlly), true, 'Elrond pays for Tactics ally');
  celeborn.d = 3;
  env.heal(celeborn, 1);
  assert.equal(celeborn.d, 1, 'Elrond boosts 1-point heal to 2 points');
}

// ============================================================================
// 4. MEC105 — Defenders of Gondor Mechanics
// ============================================================================
{
  const cfg = env.setupRoster({ party: [246, 247, 248], build: 'preset', sc: 0, easy: true, seed: 105 });
  env.init(cfg);
  const [boromir, imrahil, mablung] = env.S.team;
  // Boromir: while >= 1 resource, Gondor allies get +1 ATK
  const gAlly = env.card(256); // Squire of the Citadel (Gondor)
  env.S.team.push(gAlly);
  boromir.r = 0;
  assert.equal(env.atk(gAlly), C[256].attack, 'Boromir with 0 res gives no ATK buff');
  boromir.r = 1;
  assert.equal(env.atk(gAlly), C[256].attack + 1, 'Boromir with >=1 res gives Gondor ally +1 ATK');

  // Visionary Leadership (261): Gondor characters get +1 WP while host has >= 1 resource
  const vl = env.card(261);
  boromir.a.push(vl);
  assert.equal(env.wp(gAlly), C[256].willpower + 1, 'Visionary Leadership grants +1 WP to Gondor');

  // Heir of Mardil (259): readies attached hero when gaining resource from an effect
  const hm = env.card(259);
  mablung.a.push(hm);
  mablung.t = true;
  // Mablung response on engaging enemy -> +1 resource -> Heir of Mardil readies Mablung!
  const spider = env.card(73); // Forest Spider
  env.S.stage.push(spider);
  const mResBefore = mablung.r;
  runGen(env.engage(spider), () => 0);
  assert.equal(mablung.r, mResBefore + 1, 'Mablung gains 1 resource on engaging enemy');
  assert.equal(mablung.t, false, 'Heir of Mardil readies Mablung after effect resource');

  // Prince Imrahil: readies once per round when a character leaves play
  imrahil.t = true;
  runGen(env.damage(gAlly, 5), () => 0); // kills Squire of the Citadel -> leaves play -> Imrahil readies!
  assert.ok(!env.S.team.includes(gAlly), 'Squire of the Citadel defeated');
  assert.equal(imrahil.t, false, 'Prince Imrahil readied when Squire of the Citadel left play');

  // Beregond (266): -2 cost on Weapon/Armor attachments attached to him
  const beregond = env.card(266);
  env.S.team.push(beregond);
  const gShield = env.card(258); // Gondorian Shield (Armor, cost 1)
  assert.equal(env.effectiveCost(gShield, null, beregond), 0, 'Beregond reduces Armor cost by 2 (min 0)');
  beregond.a.push(gShield);
  assert.equal(env.def(beregond), C[266].defense + 2, 'Gondorian Shield gives Gondor hero +2 DEF');

  // Faramir Hero (267): +1 ATK per enemy in staging area
  const faramirH = env.card(267);
  env.S.team.push(faramirH);
  const stBefore = env.S.stage.filter(x => x.type === 'Enemy').length;
  const foe1 = env.card(73), foe2 = env.card(74);
  env.S.stage.push(foe1, foe2);
  assert.equal(env.atk(faramirH), C[267].attack + stBefore + 2, 'Faramir Hero gets +1 ATK per staging enemy');

  // Valour: Angbor the Fearless (249) gets +2 ATK and doesn't exhaust to quest at threat >= 40
  const angbor = env.card(249);
  env.S.team.push(angbor);
  env.S.threat = 35;
  assert.equal(env.atk(angbor), C[249].attack + 1, 'Angbor below 40 threat (only Boromir +1)');
  assert.equal(env.noExhaustQuest(angbor), false);
  env.S.threat = 40;
  assert.equal(env.atk(angbor), C[249].attack + 3, 'Angbor Valour +2 ATK (+ Boromir +1) at threat >= 40');
  assert.equal(env.noExhaustQuest(angbor), true, 'Angbor Valour no-exhaust quest at threat >= 40');

  // Ranger Spikes (269) Trap auto-attaches to next revealed enemy and gives -2 threat!
  const spikes = env.card(269);
  env.S.stage.push(spikes);
  const revFoe = env.card(73); // Forest Spider (threat 2)
  env.S.enc.unshift(revFoe);
  runGen(env.reveal(), () => 0);
  assert.ok(revFoe.a.includes(spikes), 'Ranger Spikes auto-attached to revealed enemy');
  assert.equal(env.risk(revFoe), Math.max(0, C[73].threat - 2), 'Ranger Spikes reduces enemy threat by 2');
}

// ============================================================================
// 5. MEC106 — Riders of Rohan Mechanics
// ============================================================================
{
  const cfg = env.setupRoster({ party: [274, 275, 276], build: 'preset', sc: 0, easy: true, seed: 106 });
  env.init(cfg);
  const [eomer, hirgon, lothiriel] = env.S.team;
  // Lothiriel gains Rohan trait while Eomer is in play
  assert.equal(env.trait(lothiriel, 'Rohan'), true, 'Lothiriel gains Rohan trait when Eomer is in play');

  // Firefoot (287): +2 ATK on Eomer (+1 on others)
  const firefoot = env.card(287);
  eomer.a.push(firefoot);
  assert.equal(env.atk(eomer), C[274].attack + 2, 'Firefoot gives Eomer +2 ATK');

  // War Axe (290): +1 ATK per Restricted attachment (Firefoot is Restricted, War Axe is Restricted -> +2!)
  const warAxe = env.card(290);
  eomer.a.push(warAxe);
  assert.equal(env.atk(eomer), C[274].attack + 2 + 2, 'War Axe gives +1 ATK per Restricted attachment (Firefoot + War Axe)');

  // Escort from Edoras (278): +2 WP while committed to quest
  const escort = env.card(278);
  env.S.team.push(escort);
  assert.equal(env.wp(escort), C[278].willpower, 'Escort from Edoras base WP when not questing');
  escort.q = true;
  assert.equal(env.wp(escort), C[278].willpower + 2, 'Escort from Edoras gets +2 WP while questing');

  // Eomund (277): when Eomund leaves play, readies all Rohan characters! Eomer also gets +2 ATK!
  const eomund = env.card(277);
  env.S.team.push(eomund);
  eomer.t = true; lothiriel.t = true;
  const eomerAtkBefore = env.atk(eomer);
  runGen(env.damage(eomund, 5), () => 0);
  assert.equal(eomer.t, false, 'Eomund leave-play readied Eomer');
  assert.equal(lothiriel.t, false, 'Eomund leave-play readied Lothiriel');
  assert.equal(env.atk(eomer), eomerAtkBefore + 2, 'Eomer gained +2 ATK when ally left play');
}

// ============================================================================
// 6. Cooperative 2-Player with Starter Decks (MEC103 + MEC105)
// ============================================================================
{
  const c2 = {
    sc: 0, first: 0, seed: 2026, easy: true,
    seats: [
      { ids: [...starterDecks[0].heroes], list: [...starterDecks[0].list] }, // Dwarves of Durin
      { ids: [...starterDecks[2].heroes], list: [...starterDecks[2].list] }  // Defenders of Gondor
    ]
  };
  const g = coop.game(c2);
  let p = g.next().value;
  assert.equal(p.p, 0, 'Co-op 2P starts with Player 1 (Dwarves)');
  p = g.next(0).value; // P1 keeps hand
  assert.equal(p.p, 1, 'Co-op 2P asks Player 2 (Gondor)');
  p = g.next(0).value; // P2 keeps hand -> Resource -> Planning P1
  assert.equal(env.S.team.length, 6, '6 Starter Deck heroes on Co-op board');
  // Verify Dain Ironfoot aura buffs Ori in Co-op too
  const dain2 = env.S.team.find(h => h.i === 190);
  const ori2 = env.S.team.find(h => h.i === 191);
  assert.ok(dain2 && ori2);
  assert.equal(env.wp(ori2), C[191].willpower + 1, 'Dain aura works in Co-op 2P');
  // Verify Boromir aura buffs Gondor ally in Co-op too
  const boro2 = env.S.team.find(h => h.i === 246);
  boro2.r = 1;
  const gAlly2 = env.card(250); gAlly2.ctrl = 1; gAlly2.owner = 1;
  env.S.team.push(gAlly2);
  assert.equal(env.atk(gAlly2), C[250].attack + 1, 'Boromir aura works in Co-op 2P');
}

// ============================================================================
// 7. Expansion Toggle UI Verification in Built Bundle (MEC103–106 ON vs OFF)
// ============================================================================
{
  const html = fs.readFileSync(__dirname + '/dist/LOTR-v1.0.html', 'utf8');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const appScript = scriptMatches[scriptMatches.length - 1][1];
  const store = new Map();
  const makeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(), innerHTML: '', textContent: '', value: '', hidden: false, open: false, disabled: false,
    dataset: {}, style: { setProperty() {} },
    classList: { _s: new Set(), add(...a) { a.forEach(x => this._s.add(x)); }, remove(...a) { a.forEach(x => this._s.delete(x)); }, toggle(x, v) { if (v ?? !this._s.has(x)) this._s.add(x); else this._s.delete(x); }, contains(x) { return this._s.has(x); } },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
    querySelector() { return makeEl(); }, querySelectorAll() { return []; },
    addEventListener() {}, append() {}, close() { this.open = false; }, showModal() { this.open = true; },
    focus() {}, scrollBy() {}, getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; },
    getContext() { return { createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, arc() {}, ellipse() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, clearRect() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fillText() {}, measureText: () => ({ width: 0 }), getImageData: () => ({ data: [] }), putImageData() {} }; },
    toDataURL() { return 'data:image/png;base64,'; }
  });
  const appEl = makeEl('div'), modalEl = makeEl('dialog'), tipEl = makeEl('div');
  const sandbox = {
    window: null, document: {
      body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'),
      querySelector: s => s === '#app' ? appEl : s === '#modal' ? modalEl : s === '#tip' ? tipEl : makeEl(),
      querySelectorAll: () => [], createElement: makeEl, addEventListener() {}, hidden: false, activeElement: null
    },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      get length() { return store.size; },
      key: i => [...store.keys()][i]
    },
    matchMedia: () => ({ matches: false }),
    innerWidth: 1280, innerHeight: 800,
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, removeEventListener() {},
    location: { href: 'http://localhost/', origin: 'http://localhost', search: '', hash: '', pathname: '/' },
    history: { replaceState() {} },
    URL: { createObjectURL: () => '', revokeObjectURL() {} },
    Blob: function () {},
    console, Math, Date, JSON, Map, Set, Array, Object, Number, String, Boolean, RegExp, Error, Promise, structuredClone,
    scrollTo() {}
  };
  sandbox.window = sandbox;
  const ui = new Function('window', 'document', 'localStorage', 'matchMedia', 'innerWidth', 'innerHeight', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'URL', 'Blob', 'scrollTo',
    appScript + '\nreturn { ExpansionPack, configPage, showSetup, setupAction, action, allHeroIds, enabledStarterDecks, enabledPlayerCards, libraryCards, get buildState(){return buildState}, get app(){return app}, get modal(){return modal} };'
  )(sandbox.window, sandbox.document, sandbox.localStorage, sandbox.matchMedia, sandbox.innerWidth, sandbox.innerHeight, sandbox.setTimeout, sandbox.clearTimeout, sandbox.requestAnimationFrame, sandbox.cancelAnimationFrame, sandbox.URL, sandbox.Blob, sandbox.scrollTo);

  // Default state: MEC101..MEC106 all enabled
  assert.equal(ui.ExpansionPack.isEnabled('mec103'), true);
  assert.equal(ui.ExpansionPack.isEnabled('mec104'), true);
  assert.equal(ui.ExpansionPack.isEnabled('mec105'), true);
  assert.equal(ui.ExpansionPack.isEnabled('mec106'), true);
  const baseHeroes = ui.allHeroIds().length;
  const baseStarters = ui.enabledStarterDecks().length;
  assert.ok(baseHeroes >= 29, 'At least 29 Heroes available when MEC103–106 ON');
  assert.ok(baseStarters >= 4, 'At least 4 Starter Decks available when ON');
  assert.ok(ui.libraryCards().length >= 301, 'At least 301 non-token cards in library when MEC102–106 ON');

  // Solo setup renders MEC103–106 heroes + presets button
  ui.configPage(false);
  assert.ok(ui.app.innerHTML.includes('Dáin Ironfoot'), 'Hero picker shows Dáin Ironfoot');
  assert.ok(ui.app.innerHTML.includes('Galadriel'), 'Hero picker shows Galadriel');
  assert.ok(ui.app.innerHTML.includes('Boromir'), 'Hero picker shows Boromir');
  assert.ok(ui.app.innerHTML.includes('Éomer'), 'Hero picker shows Éomer');
  assert.ok(ui.app.innerHTML.includes((6 + baseStarters) + ' dek siap pakai'), 'Shows Core + Starter presets');

  // Selecting preset6 (Dwarves of Durin) fills [190, 191, 192] with style='preset'
  ui.setupAction('preset6');
  assert.deepEqual(ui.buildState.ids, [190, 191, 192]);
  assert.equal(ui.buildState.style, 'preset');

  // Toggle MEC103 OFF -> Dáin/Ori/Bifur dropped cleanly, 4 fewer Heroes, 1 fewer Starter Deck
  ui.ExpansionPack.toggle('mec103');
  assert.equal(ui.ExpansionPack.isEnabled('mec103'), false);
  assert.equal(ui.allHeroIds().length, baseHeroes - 4, '4 fewer Heroes after toggling MEC103 OFF');
  assert.equal(ui.enabledStarterDecks().length, baseStarters - 1, '1 fewer Starter Deck after toggling MEC103 OFF');
  assert.deepEqual(ui.buildState.ids, [], 'Disabled MEC103 heroes removed from active Solo roster');

  // Preset "Hanya Core Set" -> back to 12 Core Heroes, 0 Starter Decks, 138 Library Cards
  ui.ExpansionPack.applyPreset('core');
  assert.equal(ui.allHeroIds().length, 12, '12 Core Heroes when Core-only preset active');
  assert.equal(ui.enabledStarterDecks().length, 0, '0 Starter Decks when Core-only preset active');
  assert.equal(ui.libraryCards().length, 138, '138 Core cards in library when Core-only preset active');

  // Preset "nextwave" -> restores all installed expansion Heroes & Starter Decks
  ui.ExpansionPack.applyPreset('nextwave');
  assert.equal(ui.allHeroIds().length, baseHeroes, 'All installed Heroes restored with nextwave preset');
  assert.equal(ui.enabledStarterDecks().length, baseStarters, 'All installed Starter Decks restored');
}

console.log('Lulus · MEC103–106 (4 Dek Starter, 17 Hero, 112 Kartu Baru, Solo & Kooperatif 2P, & Toggle Ekspansi)');
