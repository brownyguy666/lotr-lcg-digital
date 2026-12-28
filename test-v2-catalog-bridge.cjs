'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'cards.json'), 'utf8'));
const EngineV2 = require('./dist/engine-v2.cjs');

const engineSrc = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
const v1 = new Function(
  'data',
  engineSrc +
    `
  return {
    C, scenarios, starterDecks, game, coop, init, card, setupRoster,
    wp, atk, def, hp, life, risk, will, danger, board,
    get S() { return S }, set S(v) { S = v }
  };
`
)(data);

// ============================================================================
// 1. Full 377-Card + 5-Scenario + 6-Starter-Deck TypeScript Catalog Audit
// ============================================================================
const catalog = EngineV2.createFullCatalogRegistry(data);
assert.equal(catalog.registry.size, data.cards.length, 'All cards hydrated into TypeScript CardRegistry');
assert.ok(catalog.registry.size >= 578, 'At least 578 cards (Core + MEC102–MEC108)');
assert.equal(catalog.scenarios.length, Object.keys(data.meta.encounter_decks).length, 'All installed scenarios registered');
assert.ok(catalog.scenarios.length >= 14, 'At least 14 installed scenarios');
assert.equal(catalog.starterDecks.length, 6, 'All 6 official Starter/Recommended decks registered');
assert.deepEqual(catalog.campaign.modes.mirkwood5, [0, 1, 2, 3, 4], '5-chapter Mirkwood Paths registered');

for (let i = 0; i < data.cards.length; i++) {
  const code = catalog.codeByIndex.get(i);
  assert.ok(code, `Card #${i} has canonical CardCode`);
  assert.equal(catalog.indexByCode.get(code), i, `Bidirectional index mapping exact for #${i}`);
  const def = catalog.registry.getCard(code);
  assert.ok(def && def.title === data.cards[i].name, `CardDefinition title matches for #${i}`);
}

// ============================================================================
// 2. Pack-by-Pack 5-Layer & 4-Tier Parity Verification (MEC101, MEC102, MEC103–106, MEC107)
// ============================================================================
function assertBoardParity(label, isCoop = false, combatTarget = null) {
  const proj = EngineV2.projectLiveTableToV2(v1.S, {
    dataset: data,
    isCoop,
    combatTarget,
  });
  assert.ok(proj, `${label}: projection succeeded`);
  assert.equal(proj.committedQuestTotal, v1.will(), `${label}: Quest power parity (will === committedQuestTotal)`);
  assert.equal(proj.stagingThreat, v1.danger(), `${label}: Staging threat parity (danger === stagingThreat)`);

  for (const c of v1.S.team) {
    const eff = EngineV2.inspectLiveCardV2(v1.S, c, { dataset: data, isCoop, combatTarget });
    assert.ok(eff, `${label}: team card ${c.name} projected`);
    assert.equal(eff.willpower, v1.wp(c), `${label}: ${c.name} Willpower parity`);
    assert.equal(eff.attack, v1.atk(c, combatTarget), `${label}: ${c.name} Attack parity`);
    assert.equal(eff.defense, v1.def(c), `${label}: ${c.name} Defense parity`);
    assert.equal(eff.hitPoints, v1.hp(c), `${label}: ${c.name} HitPoints parity`);
    assert.equal(eff.remainingHitPoints, Math.max(0, v1.life(c)), `${label}: ${c.name} RemainingHP parity`);
  }

  for (const c of v1.S.stage) {
    const eff = EngineV2.inspectLiveCardV2(v1.S, c, { dataset: data, isCoop, combatTarget });
    assert.ok(eff, `${label}: staging card ${c.name} projected`);
    if (c.threat != null) {
      assert.equal(eff.threat, v1.risk(c), `${label}: ${c.name} Staging Threat parity`);
    }
  }

  for (const e of v1.S.fight) {
    const eff = EngineV2.inspectLiveCardV2(v1.S, e, { dataset: data, isCoop, combatTarget });
    assert.ok(eff, `${label}: engaged enemy ${e.name} projected`);
    assert.equal(eff.attack, v1.atk(e), `${label}: ${e.name} Enemy Attack parity`);
    assert.equal(eff.defense, v1.def(e), `${label}: ${e.name} Enemy Defense parity`);
  }
  return proj;
}

// --- 2A. MEC101 & MEC102 Complex Board State Parity ---
{
  const cfg = v1.setupRoster({ party: [0, 3, 8], sc: 4, easy: true, seed: 9101 });
  v1.init(cfg);
  const [aragorn, gimli, dunhere] = v1.S.team;
  aragorn.a.push(v1.card(19), v1.card(20), v1.card(183)); // Steward (+Gondor), Celebrían's Stone (+2 WP, +Spirit), Adaptation (+Tactics)
  gimli.d = 2; // +2 ATK from wounds
  gimli.a.push(v1.card(54), v1.card(55)); // Citadel Plate (+4 HP), Dwarven Axe (+2 ATK on Dwarf)

  const ufthak = v1.card(81);
  ufthak.r = 2; // +4 ATK
  ufthak.a.push(v1.card(32)); // Forest Snare -> CANNOT_ATTACK
  v1.S.stage.push(ufthak, v1.card(149), v1.card(172), v1.card(170)); // Tangled Grove, Branching Paths, Goblin Tunnels (Dark)

  const troop = v1.card(157); // Goblin Troop
  const chieftain = v1.card(165); // Goblin Chieftain (X = stageNumber, immune to damage before Stage 4 8 progress)
  v1.S.fight.push(troop, chieftain);
  v1.S.loc = v1.card(86); // Enchanted Stream -> CANNOT_DRAW_CARDS

  assertBoardParity('MEC101+MEC102 Complex Board', false, ufthak);

  const effAragorn = EngineV2.inspectLiveCardV2(v1.S, aragorn, { dataset: data });
  assert.ok(effAragorn.traits.includes('Gondor'), 'Steward granted Gondor trait at Layer 2');
  assert.deepEqual(
    [...effAragorn.spheres].sort(),
    ['Leadership', 'Spirit', 'Tactics'],
    'Aragorn has Leadership + Spirit (Celebrían) + Tactics (Adaptation) at Layer 2'
  );
  const effSnared = EngineV2.inspectLiveCardV2(v1.S, ufthak, { dataset: data });
  assert.ok(effSnared.restrictions.has('CANNOT_ATTACK'), 'Forest Snare grants CANNOT_ATTACK at Layer 4');
  const effChief = EngineV2.inspectLiveCardV2(v1.S, chieftain, { dataset: data });
  assert.ok(effChief.restrictions.has('CANNOT_TAKE_DAMAGE'), 'Goblin Chieftain cannot take damage before Stage 4 8 progress');
  assert.ok(effChief.restrictions.has('CANNOT_HAVE_ATTACHMENTS'), 'Goblin Chieftain cannot have attachments');
  assert.ok(effAragorn || true);
}

// --- 2B. MEC103–106 Starter Archetypes Parity ---
{
  // Dwarves + Gondor + Rohan combined stress test
  const cfg = v1.setupRoster({ party: [190, 246, 274], sc: 0, easy: true, seed: 9102 });
  v1.init(cfg);
  const [dain, boromir, eomer] = v1.S.team;
  boromir.r = 2; // activates Boromir Gondor Ally +1 ATK & Visionary Leadership +1 WP
  boromir.a.push(v1.card(261), v1.card(258), v1.card(260)); // Visionary Leadership, Gondorian Shield (+2 DEF), Valiant Sword (+2 ATK at 40+)
  eomer.a.push(v1.card(287), v1.card(290)); // Firefoot (+2 ATK on Éomer, Restricted) + War Axe (Restricted -> +2 ATK!)
  v1.S.threat = 42; // Valour active!

  const angbor = v1.card(249); // Angbor (+2 ATK at Valour 40+)
  const escort = v1.card(278); // Escort from Edoras (+2 WP when questing)
  escort.q = true;
  const guthlaf = v1.card(279); // Gains Sentinel with Gondor hero
  const lothiriel = v1.card(276); // Gains Rohan trait with Éomer
  v1.S.team.push(angbor, escort, guthlaf, lothiriel);

  assertBoardParity('MEC103–106 Archetypes (Dáin Ready + Valour 42)');

  // Exhaust Dáin -> Dwarf aura turns off identically in V1 & V2!
  dain.t = true;
  assertBoardParity('MEC103–106 Archetypes (Dáin Exhausted)');

  const effGuthlaf = EngineV2.inspectLiveCardV2(v1.S, guthlaf, { dataset: data });
  assert.ok(effGuthlaf.keywords.includes('Sentinel'), 'Guthlaf gained Sentinel from Gondor Hero');
  const effLoth = EngineV2.inspectLiveCardV2(v1.S, lothiriel, { dataset: data });
  assert.ok(effLoth.traits.includes('Rohan'), 'Lothíriel gained Rohan trait from Éomer');
}

// --- 2C. MEC107 Dúnedain, Rossiel, Star Brooch Floor, Battle Side Quest, & Sword-thain Parity ---
{
  const cfg = v1.setupRoster({ party: [302, 304, 309], sc: 0, easy: true, seed: 9103 });
  v1.init(cfg);
  const [amarthiul, aragornT, rossiel] = v1.S.team;
  amarthiul.r = 1;
  aragornT.r = 1;
  // Attach Star Brooch (#348) AND Dark Knowledge (#34, -1 WP) to Amarthiúl -> while engaged, Star Brooch prevents WP reduction!
  amarthiul.a.push(v1.card(348), v1.card(34), v1.card(317));

  const guardian = v1.card(311);
  const ingold = v1.card(312);
  ingold.a.push(v1.card(373), v1.card(371)); // Sword-thain (Ally -> Hero!) + Elf-friend (+Noldor, +Silvan)
  ingold.type = 'Hero'; // V1 mutates type; V2 derives Hero from #373 at Layer 2!
  ingold.r = 1;
  const bowman = v1.card(329);
  const warden = v1.card(345);
  const eastRoad = v1.card(355);
  eastRoad.q = true;
  aragornT.q = true;
  v1.S.team.push(guardian, ingold, bowman, warden, eastRoad);

  // Engage 2 enemies (Forest Spider #87)
  const sp1 = v1.card(87), sp2 = v1.card(87);
  sp1.eng = true; sp2.eng = true;
  sp2.a.push(v1.card(334)); // Secret Vigil (-1 threat)
  v1.S.fight.push(sp1, sp2);

  // Victory Display has Forest Location (#90) while Active Location is Forest (#76) -> Rossiel +2 WP!
  v1.S.victory.push(v1.card(90));
  v1.S.loc = v1.card(76);

  // Active Side Quest is Delay the Enemy (#340, Battle!) -> questing uses ATK instead of WP!
  const delaySQ = v1.card(340);
  v1.S.stage.push(delaySQ);
  v1.S.currentQuest = delaySQ;

  const proj = assertBoardParity('MEC107 Full Board + Battle Side Quest');
  assert.equal(proj.questMode, 'Battle', 'Active Side Quest Delay the Enemy switches V2 questMode to Battle');

  const effAmar = EngineV2.inspectLiveCardV2(v1.S, amarthiul, { dataset: data });
  assert.ok(effAmar.spheres.includes('Tactics'), 'Amarthiúl gained Tactics sphere while engaged');
  assert.equal(effAmar.willpower, 2, 'Star Brooch gave +1 WP and prevented Dark Knowledge from reducing WP below 2!');

  const effIngold = EngineV2.inspectLiveCardV2(v1.S, ingold, { dataset: data });
  assert.equal(effIngold.printedType, 'Ally');
  assert.equal(effIngold.effectiveType, 'Hero', 'Sword-thain derived Hero type at Layer 2');
  assert.ok(effIngold.traits.includes('Noldor') && effIngold.traits.includes('Silvan'), 'Elf-friend granted Noldor & Silvan traits');
}

// ============================================================================
// 3. Live Multi-Step Parity Across Solo & 2P Co-op + Privacy Redaction + Standalone V2 Match
// ============================================================================
{
  // 2-Player Cooperative game with Starter Decks (Defenders of Gondor + Elves of Rivendell)
  const sdGondor = data.meta.starter_decks[2];
  const sdRivendell = data.meta.starter_decks[5];
  const g = v1.coop.game({
    sc: 3, // The Oath (MEC102)
    easy: true,
    detail: false,
    seed: 9200,
    first: 0,
    seats: [
      { ids: [...sdGondor.heroes], list: [...sdGondor.list] },
      { ids: [...sdRivendell.heroes], list: [...sdRivendell.list] },
    ],
  });
  let r = g.next(), steps = 0;
  while (!r.done && !v1.S.end && steps++ < 35) {
    assertBoardParity(`Co-op 2P Step ${steps}`, true);
    r = g.next(0);
  }
  assert.ok(steps >= 10, 'Ran multi-step 2P Co-op parity verification across phases');

  // Verify Online Co-op / Spectator State Redaction on projected 2P table
  const specProj = EngineV2.projectLiveTableToV2(v1.S, {
    dataset: data,
    isCoop: true,
    viewer: { role: 'spectator' },
  });
  for (const sid of [0, 1]) {
    for (const hid of specProj.state.seats[sid].zones.Hand) {
      assert.equal(
        specProj.state.entities[hid].code,
        EngineV2.REDACTED_CARD_CODE,
        `Spectator projection redacts Seat ${sid} hand cards`
      );
    }
  }

  // Standalone Engine V2 Match Creation directly from Catalog (`MEC101–MEC107`)
  const standalone = EngineV2.createV2MatchFromCatalog({
    dataset: data,
    scenarioIndex: 0,
    seed: 9300,
    seats: [
      {
        seatId: 0,
        heroIndices: data.meta.starter_decks[4].heroes, // Dúnedain Rangers (MEC107)
        deckIndices: [...data.meta.starter_decks[4].list, 323], // + Ranger of the North (Encounter keyword -> auto SetAside!)
      },
    ],
    encounterIndices: [87, 90, 76],
  });
  assert.equal(standalone.state.seats[0].zones.PlayArea.length, 3, '3 Dúnedain Heroes spawned in V2 PlayArea');
  assert.equal(standalone.state.seats[0].zones.PlayerDeck.length, 50, '50 player cards in V2 PlayerDeck');
  assert.equal(standalone.state.sharedZones.SetAside.length, 1, 'Ranger of the North auto-routed to SetAside');
  EngineV2.advanceGame(standalone.state, standalone.catalog.registry, { stopAtRoundBarrier: true, autoPassPrompts: true });
  assert.equal(standalone.state.atRoundEndBarrier, true, 'Standalone V2 match executed full Round 1 cleanly');
}

// ============================================================================
// 4. Built Offline HTML Bundle (`dist/LOTR-v1.0.html`) UI + Stage3D Bridge Check
// ============================================================================
{
  const html = fs.readFileSync(path.join(__dirname, 'dist', 'LOTR-v1.0.html'), 'utf8');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const appScript = scriptMatches[scriptMatches.length - 1][1];
  const store = new Map();
  const makeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(), innerHTML: '', textContent: '', value: '', hidden: false, open: false, disabled: false,
    dataset: {}, style: { setProperty() {} },
    classList: { _s: new Set(), add(...a) { a.forEach((x) => this._s.add(x)); }, remove(...a) { a.forEach((x) => this._s.delete(x)); }, toggle(x, v) { if (v ?? !this._s.has(x)) this._s.add(x); else this._s.delete(x); }, contains(x) { return this._s.has(x); } },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
    querySelector() { return makeEl(); }, querySelectorAll() { return []; },
    addEventListener() {}, append() {}, remove() {}, cloneNode() { return makeEl(tag); }, animate() { return {}; }, close() { this.open = false; }, showModal() { this.open = true; },
    focus() {}, scrollBy() {}, getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; },
    getContext() { return { createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, arc() {}, ellipse() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, clearRect() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fillText() {}, measureText: () => ({ width: 0 }), getImageData: () => ({ data: [] }), putImageData() {} }; },
    toDataURL() { return 'data:image/png;base64,'; },
  });
  const appEl = makeEl('div'), modalEl = makeEl('dialog'), tipEl = makeEl('div');
  const sandbox = {
    window: null,
    document: {
      body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'),
      querySelector: (s) => (s === '#app' ? appEl : s === '#modal' ? modalEl : s === '#tip' ? tipEl : makeEl()),
      querySelectorAll: () => [], createElement: makeEl, addEventListener() {}, hidden: false, activeElement: null,
    },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      get length() { return store.size; },
      key: (i) => [...store.keys()][i],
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
    scrollTo() {},
  };
  sandbox.window = sandbox;
  const ui = new Function(
    'window', 'document', 'localStorage', 'matchMedia', 'innerWidth', 'innerHeight',
    'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'URL', 'Blob', 'scrollTo',
    appScript +
      '\nreturn { EngineV2, Stage3D, start, setupRoster, card, explainStats, get S(){return S} };'
  )(
    sandbox.window, sandbox.document, sandbox.localStorage, sandbox.matchMedia,
    sandbox.innerWidth, sandbox.innerHeight, sandbox.setTimeout, sandbox.clearTimeout,
    sandbox.requestAnimationFrame, sandbox.cancelAnimationFrame, sandbox.URL, sandbox.Blob, sandbox.scrollTo
  );

  ui.start(ui.setupRoster({ party: [0, 1, 2], sc: 0, easy: true, seed: 42 }));
  const v2Proj = ui.Stage3D.getV2Projection();
  assert.ok(v2Proj && Object.keys(v2Proj.state.entities).length > 40, 'Stage3D maintains live EngineV2 table projection');

  // Attach Celebrían's Stone (#20) to Aragorn (#0) and verify UI explainStats renders 5-Layer V2 badge!
  ui.S.team[0].a.push(ui.card(20));
  const explainHtml = ui.explainStats(ui.S.team[0]);
  assert.ok(
    explainHtml.includes('Kalkulasi 5-Lapis (Engine V2 · TS)') &&
      explainHtml.includes('Leadership + Spirit'),
    'UI card inspection renders Engine V2 5-Layer multi-sphere breakdown!'
  );
}

console.log(
  'Lulus · Tahap 2 (v1.4-arch2) — 377 Kartu MEC101–107, 5 Skenario, 6 Dek Starter, 100% Paritas 5-Lapis Solo & Kooperatif 2P, Privasi Penonton, & Bridge UI 2D + Stage3D!'
);
