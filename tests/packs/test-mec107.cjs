'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const { loadDataset, readEngineSource, readBundleHtml } = require('../harness.cjs');
const data = loadDataset();
const engineSrc = readEngineSource();
const env = new Function('data', engineSrc + `
  return {
    C, scenarios, starterDecks, game, coop, init, setup, card, by, pull,
    presetFor, buildDeck, deckStatus, deckList, verifyDeck, setupRoster, validateHeroes,
    trait, match, wp, atk, def, hp, risk, will, effectiveCost, noExhaustQuest, noExhaustCombat,
    engagedCount, isSideQuest, sharesVictoryTrait, discardFromHand, defeatSideQuest,
    ability, use, abilities, targets, refresh, heal, damage, progress, engage, reveal, threat,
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
// 1. Metadata, 75 MEC107 Cards, Encounter Card & Official 50-Card Decks
// ============================================================================
assert.ok(C.length >= 377, 'cards.json must have at least 377 entries (302 prior + 75 MEC107)');
const mec107Cards = C.filter(c => c.pack === 'mec107');
assert.equal(mec107Cards.length, 75, 'MEC107 must have 75 unique cards');
assert.equal(mec107Cards.filter(c => c.type === 'Hero').length, 8, 'MEC107 must have 8 Heroes');
assert.equal(mec107Cards.filter(c => c.type === 'Player Side Quest').length, 5, 'MEC107 must have 5 Player Side Quests');
assert.equal(C[323].name, 'Ranger of the North');
assert.equal(C[323].encounter, true, 'Ranger of the North has encounter keyword');
assert.equal(C[340].battle, true, 'Delay the Enemy has Battle keyword');

// Reject Ranger of the North in player deck, reject duplicate Aragorn heroes, enforce Limit 1 per Player Side Quest
assert.throws(() => env.validateHeroes([0, 304, 1]), /berbeda|unik|Aragorn/i, 'Cannot combine Core Aragorn (0) and Tactics Aragorn (304)');
assert.throws(() => env.deckStatus([302, 303, 304], [...starterDecks[4].list.slice(0, 49), 323]), /Hanya kartu pemain/, 'Deck with Ranger of the North (Encounter keyword) must be rejected');
assert.throws(() => env.deckStatus([302, 303, 304], [...starterDecks[4].list.slice(0, 48), 325, 325]), /Maksimal|salinan|Send for Aid/i, 'Deck with 2 copies of a Player Side Quest (Limit 1) must be rejected');

// Validate both official MEC107 50-card Starter/Recommended Decks
assert.ok(starterDecks.length >= 6, 'Must have at least 6 official Starter/Recommended Decks (4 MEC103–106 + 2 MEC107)');
const expectedM7 = [
  [4, 'mec107', 'Dúnedain Rangers', [302, 303, 304]],
  [5, 'mec107', 'Elves of Rivendell', [306, 6, 10]]
];
for (const [idx, id, name, heroes] of expectedM7) {
  const sd = starterDecks[idx];
  assert.equal(sd.id, id);
  assert.equal(sd.name, name);
  assert.deepEqual(sd.heroes, heroes);
  assert.equal(sd.list.length, 50, `${name} has exactly 50 player cards`);
  assert.equal(env.presetFor(heroes), 6 + idx, `${name} resolves to preset ${6 + idx}`);
  const st = env.deckStatus(heroes, sd.list);
  assert.equal(st.ready, true, `${name} is deckStatus ready`);
  assert.equal(st.starter, true, `${name} recognized as official preset`);
  assert.equal(st.outside.length, 0, `${name} has 0 off-sphere cards`);
  env.verifyDeck(heroes, sd.list);
  const cfg = env.setupRoster({ party: [...heroes], build: 'preset', sc: 0, easy: true, seed: 2000 + idx });
  const g = env.game(cfg);
  let p = g.next().value;
  assert.equal(p.mode, 'start', `${name} starts cleanly`);
  p = g.next(0).value;
  assert.equal(env.S.team.length, 3);
  assert.equal(env.S.hand.length, 7);
}

// ============================================================================
// 2. Dúnedain Archetype: Amarthiúl, Halbarad, Tactics Aragorn, Engaged Scaling
// ============================================================================
{
  const cfg = env.setupRoster({ party: [302, 303, 304], build: 'preset', sc: 0, easy: true, seed: 3001 });
  env.init(cfg);
  const [amarthiul, halbarad, aragorn] = env.S.team;
  const guardian = env.card(311); // Guardian of Arnor (DEF 1, +1 per engaged)
  const bowman = env.card(329);   // Fornost Bowman (ATK 1, +1 per engaged, Ranged)
  const warden = env.card(345);   // Warden of Annúminas (WP 0, +1 per engaged)
  env.S.team.push(guardian, bowman, warden);

  assert.equal(env.match(amarthiul, 'Tactics'), false, 'Amarthiúl has no Tactics icon with 0 engaged enemies');
  assert.equal(env.noExhaustQuest(halbarad), false, 'Halbarad exhausts to quest with 0 engaged enemies');
  assert.equal(env.def(guardian), 1);
  assert.equal(env.atk(bowman), 1);
  assert.equal(env.wp(warden), 0);

  // Engage 1 enemy (Forest Spider #87: DEF 1)
  const spider = env.card(87);
  spider.eng = true;
  env.S.fight.push(spider);
  assert.equal(env.engagedCount(), 1);
  assert.equal(env.match(amarthiul, 'Tactics'), true, 'Amarthiúl gains Tactics resource icon with >=1 engaged enemy');
  assert.equal(env.noExhaustQuest(halbarad), true, 'Halbarad does not exhaust to quest when engaged');
  assert.equal(env.def(spider), 0, 'Tactics Aragorn reduces engaged enemy DEF by 1 (1 -> 0)');
  assert.equal(env.def(guardian), 2, 'Guardian of Arnor +1 DEF with 1 engaged');
  assert.equal(env.atk(bowman), 2, 'Fornost Bowman +1 ATK with 1 engaged');
  assert.equal(env.wp(warden), 1, 'Warden of Annúminas +1 WP with 1 engaged');

  // Engage 2nd enemy -> Amarthiúl gets +1 resource in Resource phase & Heir of Valandil reduces Dúnedain cost
  const orc = env.card(73);
  orc.eng = true;
  env.S.fight.push(orc);
  const heir = env.card(315);
  amarthiul.a.push(heir);
  env.S.phase = 1;
  runGen(env.ability(heir), () => 0);
  assert.equal(heir.t, true, 'Heir of Valandil exhausted on Planning Action');
  assert.equal(env.effectiveCost(env.card(311)), 1, 'Heir of Valandil reduces Guardian of Arnor cost from 3 to 1 (2 engaged)');
}

// ============================================================================
// 3. Noldor Discard Engine: Arwen, Silver Harp, Galdor, Elven-light, Erestor
// ============================================================================
{
  const cfg = env.setupRoster({ party: [306, 308, 309], sc: 0, easy: true, seed: 3002 });
  env.init(cfg);
  const [arwen, erestor, rossiel] = env.S.team;
  const harp = env.card(347); // Silver Harp
  arwen.a.push(harp);
  const galdor = env.card(357); // Galdor of the Havens
  env.S.team.push(galdor);

  const elvenLight = env.card(350);
  const filler = env.card(343);
  env.S.hand = [elvenLight, filler];
  env.S.deck = [env.card(341), env.card(342), env.card(344), env.card(345)];

  // Discard Elven-light via discardFromHand -> triggers Galdor (+1 draw) and Silver Harp (returns Elven-light to hand if accepted!)
  const handBefore = env.S.hand.length;
  const g1 = env.discardFromHand(elvenLight);
  runGen(g1, p => {
    if (p.title === 'Silver Harp') return 0; // Return card to hand
    if (p.title === 'Galdor of the Havens') return 0; // Draw 1 card
    return 0;
  });
  assert.ok(env.S.hand.includes(elvenLight), 'Silver Harp returned discarded Elven-light back to hand');
  assert.equal(env.S.hand.length, handBefore + 1, 'Galdor drew 1 extra card on discard');

  // Put Elven-light into discard pile and verify it appears as a playable ability from discard!
  env.S.hand = env.S.hand.filter(x => x !== elvenLight);
  env.S.bin.push(elvenLight);
  arwen.r = 2;
  const abs = env.abilities();
  const elAb = abs.find(a => a === elvenLight);
  assert.ok(elAb, 'Elven-light in discard pile is available as an Action to return to hand for 1 Spirit resource');
  runGen(env.ability(elAb), () => 0);
  assert.ok(env.S.hand.includes(elvenLight), 'Elven-light returned from discard pile to hand');
  assert.equal(arwen.r, 1, 'Paid 1 Spirit resource for Elven-light');

  // Erestor end-of-round refresh discards remaining hand
  env.S.hand = [env.card(343), env.card(344)];
  runGen(env.refresh(), () => 0);
  assert.equal(env.S.hand.length, 0, 'Erestor discards all cards from hand at end of round');
}

// ============================================================================
// 4. Player Side Quests, Battle Keyword, Victory Display, & Rossiel
// ============================================================================
{
  const cfg = env.setupRoster({ party: [302, 304, 309], sc: 0, easy: true, seed: 3003 });
  env.init(cfg);
  const [amarthiul, aragorn, rossiel] = env.S.team;
  const eastRoad = env.card(355); // East Road Ranger: +2 WP when current quest is a Side Quest
  env.S.team.push(eastRoad);

  // Put Delay the Enemy (340, Battle Side Quest, 6 QP) into staging and make it currentQuest
  const delay = env.card(340);
  env.S.stage.push(delay);
  env.S.currentQuest = delay;
  assert.equal(env.isSideQuest(delay), true);
  eastRoad.q = true;
  assert.equal(env.wp(eastRoad), 3, 'East Road Ranger gets +2 WP (1 -> 3) when committed to a side quest');
  eastRoad.q = false;

  // Battle quest uses ATK instead of WP!
  aragorn.q = true; // Aragorn Tactics: WP 2, ATK 3
  assert.equal(env.will(), env.atk(aragorn), 'Battle Side Quest uses ATK (3) instead of WP (2)');
  aragorn.q = false;

  // Test Double Back (354): completing reduces threat by 5 and moves to S.victory without advancing main quest
  const doubleBack = env.card(354);
  env.S.stage.push(doubleBack);
  env.S.currentQuest = doubleBack;
  env.S.threat = 35;
  const mainProgBefore = env.S.progress;
  runGen(env.progress(6), () => 0);
  assert.equal(env.S.threat, 30, 'Defeating Double Back reduces threat by 5');
  assert.ok(env.S.victory.includes(doubleBack), 'Defeated Double Back moved to Victory Display');
  assert.equal(env.S.progress, mainProgBefore, 'Progress on Side Quest did not advance Main Quest');
  assert.equal(env.S.currentQuest, null, 'currentQuest cleared after defeat');

  // Rossiel: gets +2 WP if a Location in Victory Display shares trait with Active Location, +2 DEF if Enemy shares trait
  const forestLoc = env.card(90); // Old Forest Road (Forest)
  const forestActive = env.card(76); // Great Forest Web (Forest)
  env.S.victory.push(forestLoc);
  env.S.loc = forestActive;
  assert.equal(env.wp(rossiel), 4, 'Rossiel gets +2 WP (2 -> 4) matching Forest Location in Victory Display');
}

// ============================================================================
// 5. Encounter Keyword (Ranger Summons / Ranger of the North), Favor of the Valar, Sword-thain
// ============================================================================
{
  const cfg = env.setupRoster({ party: [302, 303, 304], build: 'preset', sc: 0, easy: true, seed: 3004 });
  env.init(cfg);
  const [amarthiul] = env.S.team;
  // Set-aside check: Dúnedain Rangers deck includes Ranger Summons (322), so 3x Ranger of the North (323) are set aside!
  assert.equal(env.S.encounterSetAside.filter(c => c.i === 323).length, 3, '3× Ranger of the North automatically set aside when deck has Ranger Summons');

  // Play Ranger Summons -> shuffles 1 Ranger of the North into encounter deck and removes Ranger Summons from game
  const summons = env.card(322);
  env.S.hand.push(summons);
  amarthiul.r = 2;
  const encBefore = env.S.enc.length;
  runGen(env.use(summons), () => 0);
  assert.equal(env.S.enc.length, encBefore + 1, 'Ranger Summons shuffled Ranger of the North into encounter deck');
  assert.equal(env.S.encounterSetAside.filter(c => c.i === 323).length, 2, '2× Ranger of the North remain set aside');
  assert.equal(env.S.bin.includes(summons), false, 'Ranger Summons removed from game (not in discard pile)');

  // Reveal Ranger of the North -> enters player control + deals 2 damage to an enemy (or 2 progress) + surges!
  const rotN = env.S.enc.find(c => c.i === 323);
  env.S.enc = [rotN, env.card(90)]; // put Ranger of the North on top, Old Forest Road next for Surge
  const spider = env.card(87); // Forest Spider (4 HP)
  env.S.stage.push(spider);
  runGen(env.reveal(), p => {
    const k = p.opts?.findIndex(o => o.c === spider);
    return k >= 0 ? k : 0;
  });
  assert.ok(env.S.team.includes(rotN), 'Revealed Ranger of the North enters play under player control');
  assert.equal(spider.d, 2, 'Ranger of the North dealt 2 damage to Forest Spider');
  assert.ok(env.S.stage.some(c => c.i === 90), 'Ranger of the North triggered Surge and revealed next encounter card');

  // Favor of the Valar (372): threat 50 -> saved and reset to 45!
  const favor = env.card(372);
  env.S.hand.push(favor);
  amarthiul.r = 3;
  runGen(env.use(favor), () => 0);
  assert.equal(env.S.favorValar, favor, 'Favor of the Valar attached to threat dial');
  env.S.threat = 48;
  env.threat(5);
  assert.equal(env.S.threat, 45, 'Favor of the Valar saved player from 50 threat and reset threat to 45');
  assert.equal(env.S.favorValar, null, 'Favor of the Valar discarded after triggering');
  assert.equal(env.S.end, undefined, 'Player survived threat elimination via Favor of the Valar');

  // Sword-thain (373): unique Ally gains Hero type!
  const ingold = env.card(312); // Unique Leadership Ally
  env.S.team.push(ingold);
  assert.equal(ingold.type, 'Ally');
  const swordThain = env.card(373);
  env.S.hand.push(swordThain);
  amarthiul.r = 4;
  runGen(env.use(swordThain), p => {
    const k = p.opts?.findIndex(o => o.c === ingold);
    return k >= 0 ? k : 0;
  });
  assert.equal(ingold.type, 'Hero', 'Sword-thain promoted unique Ally Ingold to Hero');
}

// ============================================================================
// 6. Cooperative 2-Player with Both MEC107 Official Decks
// ============================================================================
{
  const cfg = {
    sc: 0, easy: true, detail: false, seed: 3006, first: 0,
    seats: [
      { ids: [...starterDecks[4].heroes], list: [...starterDecks[4].list] }, // Dúnedain Rangers
      { ids: [...starterDecks[5].heroes], list: [...starterDecks[5].list] }  // Elves of Rivendell
    ]
  };
  const g = coop.game(cfg);
  let p = g.next().value;
  assert.equal(p.mode, 'hand', 'Co-op 2P MEC107 starts at opening hand choice');
  p = g.next(0).value; // P1 keeps hand
  p = g.next(0).value; // P2 keeps hand -> Resource -> Planning
  assert.equal(env.S.players[0].hand.length, 7);
  assert.equal(env.S.players[1].hand.length, 7);
  assert.equal(env.S.team.length, 6);
  assert.equal(env.S.players[0].encounterSetAside.filter(c => c.i === 323).length, 3, 'Co-op sets aside 3× Ranger of the North for P1');
  // Run 25 actions cleanly through turn 1 without any runtime error
  let steps = 0;
  while (p && !env.S.end && steps++ < 25) {
    const r = g.next(0);
    if (r.done) break;
    p = r.value;
  }
  assert.ok(env.S.round >= 1, 'Co-op 2P with both MEC107 decks runs cleanly');
}

// ============================================================================
// 7. Built Bundle UI & Expansion Toggle Verification (MEC107 ON vs OFF)
// ============================================================================
{
  const html = readBundleHtml('1.0');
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
    appScript + '\nreturn { ExpansionPack, configPage, showSetup, setupAction, allHeroIds, enabledStarterDecks, enabledPlayerCards, libraryCards, dbTypes, get buildState(){return buildState}, get app(){return app} };'
  )(sandbox.window, sandbox.document, sandbox.localStorage, sandbox.matchMedia, sandbox.innerWidth, sandbox.innerHeight, sandbox.setTimeout, sandbox.clearTimeout, sandbox.requestAnimationFrame, sandbox.cancelAnimationFrame, sandbox.URL, sandbox.Blob, sandbox.scrollTo);

  assert.equal(ui.ExpansionPack.isEnabled('mec107'), true, 'MEC107 enabled by default');
  const baseHeroes = ui.allHeroIds().length;
  const baseStarters = ui.enabledStarterDecks().length;
  assert.ok(baseHeroes >= 37, 'At least 37 Heroes (12 Core + 17 MEC103–106 + 8 MEC107)');
  assert.ok(baseStarters >= 6, 'At least 6 official Starter/Recommended Decks available');
  assert.ok(ui.libraryCards().length >= 376, 'At least 376 non-token cards in library');
  assert.ok(ui.dbTypes.includes('Player Side Quest'), 'Deck Builder dbTypes includes Player Side Quest');
  assert.ok(!ui.enabledPlayerCards().includes(323), 'Ranger of the North (323) excluded from player deck builder pool');

  ui.configPage(false);
  assert.ok(ui.app.innerHTML.includes('Amarthiúl'), 'Hero picker renders Amarthiúl');
  assert.ok(ui.app.innerHTML.includes('Arwen Undómiel'), 'Hero picker renders Arwen Undómiel');
  assert.ok(ui.app.innerHTML.includes('Erestor'), 'Hero picker renders Erestor');
  assert.ok(ui.app.innerHTML.includes((6 + baseStarters) + ' dek siap pakai'), 'Shows Core + Starter/Recommended presets');

  // Selecting preset10 (Dúnedain Rangers) fills [302, 303, 304]
  ui.setupAction('preset10');
  assert.deepEqual(ui.buildState.ids, [302, 303, 304]);

  // Toggle MEC107 OFF -> drops 8 heroes & 2 starter decks cleanly
  ui.ExpansionPack.toggle('mec107');
  assert.equal(ui.ExpansionPack.isEnabled('mec107'), false);
  assert.equal(ui.allHeroIds().length, baseHeroes - 8, '8 fewer Heroes when MEC107 toggled OFF');
  assert.equal(ui.enabledStarterDecks().length, baseStarters - 2, '2 fewer Starter Decks when MEC107 toggled OFF');
  assert.deepEqual(ui.buildState.ids, [], 'Disabled MEC107 heroes dropped from active Solo roster');

  // Re-enable via preset
  ui.ExpansionPack.applyPreset('nextwave');
  assert.equal(ui.allHeroIds().length, baseHeroes, 'All installed Heroes restored');
  assert.equal(ui.enabledStarterDecks().length, baseStarters, 'All installed Starter Decks restored');
}

console.log('Lulus · MEC107 (75 Kartu, 8 Hero, 5 Player Side Quest, Battle, Encounter, Noldor Discard, Valour, Favor of the Valar, Sword-thain, Solo & Kooperatif 2P, & Toggle Ekspansi)');
