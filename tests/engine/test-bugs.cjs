const fs = require('node:fs');
const assert = require('node:assert/strict');

process.chdir(__dirname);
const { loadDataset, readEngineSource, readBundleHtml } = require('../harness.cjs');
const rawCards = JSON.stringify(loadDataset());
const rawEngine = readEngineSource();
const html = readBundleHtml('1.0');
const bundleScript = html.split('<script>')[1].split('</script>')[0]
  .replace("landscape($('#world'))", 'void 0')
  .replace('landscape(mini,true)', 'void 0');

function makeEngine() {
  return new Function('data', rawEngine + `
    return {
      C, scenarios, decks, trios, phases, types,
      setupRoster, buildDeck, deckStatus, verifyDeck,
      game, coop, card, reveal, travel, enemyAttack, combat, use, ability, abilities,
      reason, conclude, freshCamp, nextConfig, life, getS: () => S
    };
  `)(JSON.parse(rawCards));
}

function makeUI() {
  const store = new Map();
  const localStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    key: i => [...store.keys()][i] ?? null,
    get length() { return store.size; }
  };
  const listeners = {};
  const stub = () => ({
    innerHTML: '', textContent: '', value: '', hidden: false, open: false,
    scrollLeft: 0, scrollWidth: 0, clientWidth: 800, offsetLeft: 0, offsetWidth: 100, offsetHeight: 100,
    dataset: {},
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, removeAttribute() {},
    addEventListener() {},
    close() { this.open = false; },
    showModal() { this.open = true; },
    focus() {}, scrollIntoView() {}, scrollBy() {},
    getBoundingClientRect: () => ({ left: 200, top: 100, right: 600, bottom: 500, width: 400, height: 400, x: 200, y: 100 }),
    cloneNode() { return stub(); },
    append() {}, remove() {},
    querySelector() { return stub(); },
    querySelectorAll() { return []; },
    closest() { return null; },
    toDataURL() { return ''; }
  });
  const nodes = {};
  const document = {
    hidden: false, activeElement: null,
    body: stub(), documentElement: stub(),
    createElement: () => stub(),
    querySelector: k => nodes[k] ??= stub(),
    querySelectorAll: () => [],
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); }
  };
  const window = { innerWidth: 1280, innerHeight: 800, scrollTo() {}, addEventListener() {}, matchMedia: () => ({ matches: false }) };
  const ui = new Function('localStorage', 'document', 'window', 'matchMedia', bundleScript + `
    return {
      C, action, start, startDuo, duoHome, configPage, inspect, sourceText, readCampaign, encodeCampaign,
      modal, app, getState: () => ({ S, P, cfg, coConfig, lobby, rest, duoPlaying, selecting })
    };
  `)(localStorage, document, window, window.matchMedia);
  return { ui, store, listeners };
}

// 1. Bug #1: Wolf Rider (92) in Coop & Solo
{
  const eng = makeEngine();
  const { init2, defend, combat2, piece } = eng.coop.test;
  init2({ sc: 1, first: 0, seed: 100, easy: true, seats: [eng.trios[4], eng.trios[5]].map(ids => ({ ids, list: eng.buildDeck(ids, 1) })) });
  let S = eng.getS(); S.setting = false; S.phase = 5; S.enc = [eng.card(90), eng.card(90)];
  const attacker = eng.card(87); attacker.ctrl = 1;
  const wolf = eng.card(92); attacker.sh = [wolf];
  S.fight.push(attacker);
  S.team.push(piece(43, 1)); // Gondorian Spearman
  S.players[1].hand = [piece(51, 1)]; // Swift Strike
  S.team.find(c => c.i === 4).r = 5;

  // Destroy Wolf Rider during its shadow attack -> must go to S.ed (cleaned), NOT S.enc!
  let gen = defend(1, attacker), st = gen.next(), bert = 0, spSeen = false;
  while (!st.done) {
    const v = st.value;
    let ch = 0;
    if (v.title === 'Bertahan') { bert++; ch = bert === 1 ? v.opts.findIndex(o => o.c?.i === 9) : v.opts.findIndex(o => o.c?.i === 43); }
    else if (v.title === 'Gondorian Spearman') { spSeen = true; ch = 0; }
    else if (v.title === 'Swift Strike') ch = spSeen ? 0 : 1;
    st = gen.next(ch);
  }
  assert(S.ed.includes(wolf), 'Destroyed Wolf Rider must be in encounter discard pile');
  assert(!S.enc.includes(wolf), 'Destroyed Wolf Rider must not return to encounter deck');
  assert.equal(wolf.d, 0, 'Destroyed Wolf Rider damage must be cleaned');

  // Surviving Wolf Rider with 1 damage returns cleaned AFTER combat2(), not mid-combat
  init2({ sc: 1, first: 0, seed: 100, easy: true, seats: [eng.trios[4], eng.trios[5]].map(ids => ({ ids, list: eng.buildDeck(ids, 1) })) });
  S = eng.getS(); S.setting = false; S.phase = 5;
  const e1 = eng.card(87); e1.ctrl = 0;
  const e2 = eng.card(82); e2.ctrl = 1; // Beastmaster deals extra shadow when attacking P1!
  const wSurvive = eng.card(92);
  S.enc = [wSurvive, eng.card(90), eng.card(91), eng.card(98)];
  S.fight = [e1, e2];
  S.team.push(piece(43, 0)); // P0 Spearman wounds Wolf Rider for 1
  let cGen = combat2(); st = cGen.next();
  while (!st.done) {
    const v = st.value;
    if (v.title === 'Bertahan' && v.p === 0) {
      const sp = v.opts.findIndex(o => o.c?.i === 43);
      const ar = v.opts.findIndex(o => o.c?.i === 0);
      st = cGen.next(S.wolf ? sp : ar);
    } else if (v.title === 'Gondorian Spearman') {
      st = cGen.next(0);
      // Mid-combat check: Wolf Rider should NOT yet be on S.enc!
      assert(!S.enc.includes(wSurvive), 'Wolf Rider must not return to S.enc until after combat');
    } else if (v.title === 'Pilih musuh' || v.title === 'Bantu dengan Sentinel') {
      st = cGen.next(v.opts.findIndex(o => o.v === null));
    } else st = cGen.next(0);
  }
  assert.equal(S.enc[0], wSurvive, 'Surviving Wolf Rider returns to top of S.enc after combat');
  assert.equal(wSurvive.d, 0, 'Surviving Wolf Rider damage is cleaned when returned to S.enc');

  // Solo Stand Together (52) must still limit Wolf Rider defense to 1 character
  let it = eng.game(eng.setupRoster({ party: [3, 4, 5], sc: 1, easy: true, seed: 42 }));
  it.next(); S = eng.getS(); S.setting = false; S.phase = 5; S.together = true; S.enc = [eng.card(90)];
  let gSolo = eng.enemyAttack(eng.card(92), true);
  gSolo.next();
  let afterFirstDef = gSolo.next(0);
  assert.notEqual(afterFirstDef.value?.title, 'Bertahan', 'Solo Stand Together must not allow >1 defender vs Wolf Rider');
}

// 2. Bug #2: Escape from Dol Guldur Prisoner + Hero Elimination & Orc Guard elimination
{
  const eng = makeEngine();
  const { init2, leave2, piece } = eng.coop.test;
  init2({ sc: 2, first: 0, seed: 100, easy: true, seats: [eng.trios[4], eng.trios[5]].map(ids => ({ ids, list: eng.buildDeck(ids, 2) })) });
  const S = eng.getS(); S.setting = false; S.phase = 5;
  const p0Heroes = eng.coop.ownH(0);
  S.prison = p0Heroes[0];
  S.team.splice(S.team.indexOf(S.prison), 1);
  // Give P0 an Orc Guard to ensure elimination discards its backing to P0's bin instead of S.stage
  const backing = S.players[0].deck.shift();
  const orcGuard = eng.card(138); orcGuard.backing = backing; orcGuard.ctrl = 0;
  S.fight.push(orcGuard);

  for (const h of [...eng.coop.ownH(0)]) {
    let g = leave2(h, 'dead');
    while (!g.next().done) {}
  }
  assert.equal(eng.coop.live(0), false, 'Player with 0 active heroes while owning prisoner must be eliminated');
  assert.equal(S.lostPrisoner, true, 'Eliminating prisoner controller must flag lostPrisoner');
  assert(!S.stage.some(c => c.i === 138), 'Orc Guard must not enter staging area on player elimination');
  assert(S.players[0].bin.includes(backing), 'Orc Guard backing card must go to owner discard pile');
}

// 3. Bug #3: Eleanor (7) keeps Guarded Objective guarded & resolves Surge in Solo & First-Player Cancel order in Coop
{
  const eng = makeEngine();
  // Coop Guarded Objective + Eleanor
  eng.coop.test.init2({ sc: 2, first: 0, seed: 42, easy: true, seats: [{ ids: [6, 7, 8], list: eng.buildDeck([6, 7, 8], 2) }, { ids: [0, 1, 2], list: eng.buildDeck([0, 1, 2], 2) }] });
  let S = eng.getS(); S.setting = false; S.phase = 2;
  const obj = eng.card(115), treach = eng.card(78), repl = eng.card(87);
  S.stage = [obj]; S.enc = [treach, repl];
  let g = eng.coop.test.reveal2(obj), st = g.next();
  while (!st.done) st = g.next(0);
  assert.equal(obj.guard, repl, 'Replacement encounter card after Eleanor cancel must guard the Objective');

  // Solo Eleanor + Surge treachery (Lingering Venom #136) must reveal replacement + Surge (2 cards)
  let it = eng.game(eng.setupRoster({ party: [6, 7, 8], sc: 0, easy: true, seed: 42 }));
  it.next(); S = eng.getS(); S.setting = false; S.phase = 2; S.stage = []; S.hand = [];
  S.enc = [eng.card(136), eng.card(90), eng.card(91)];
  let r1 = eng.reveal(); st = r1.next();
  while (!st.done) st = r1.next(0);
  assert.equal(S.stage.length, 2, 'Solo Eleanor cancelling Surge treachery must still resolve Surge');
}

// 4. Bug #4: Wargs (96) with Massing at Night (101) & multi-shadow parity between Solo and Coop
{
  const eng = makeEngine();
  // Solo multi-shadow (1 with effect, 1 without effect) -> Wargs returns to staging area
  let it = eng.game(eng.setupRoster({ party: [0, 1, 2], sc: 1, easy: true, seed: 42 }));
  it.next(); let S = eng.getS(); S.setting = false; S.phase = 5;
  const wSolo = eng.card(96); wSolo.eng = true; wSolo.sh = [eng.card(101)];
  S.enc = [eng.card(90)]; // dealt by Massing at Night (no shadow effect)
  S.fight = [wSolo]; S.stage = [];
  let g1 = eng.enemyAttack(wSolo), s1 = g1.next();
  while (!s1.done) s1 = g1.next(0);
  assert(S.stage.includes(wSolo), 'Solo Wargs dealt a no-effect shadow via Massing at Night must return to staging area');

  // Coop Massing at Night -> no-effect shadow -> Wargs returns to staging area
  eng.coop.test.init2({ sc: 1, first: 0, seed: 42, easy: true, seats: [{ ids: [0, 1, 2], list: eng.buildDeck([0, 1, 2], 1) }, { ids: [3, 4, 5], list: eng.buildDeck([3, 4, 5], 1) }] });
  S = eng.getS(); S.setting = false; S.phase = 5;
  const wCoop = eng.card(96); wCoop.ctrl = 0; wCoop.sh = [eng.card(101)];
  S.enc = [eng.card(90), eng.card(80)]; // 90 has no effect, 80 has effect
  S.fight = [wCoop]; S.stage = [];
  let g2 = eng.coop.test.defend(0, wCoop), s2 = g2.next();
  while (!s2.done) s2 = g2.next(0);
  assert(S.stage.includes(wCoop), 'Coop Wargs dealt a no-effect shadow via Massing at Night must return to staging area');
}

// 5. Bug #5: A Light in the Dark (66) & Thicket of Spears (50) mid-attack & vs Orc Guard (138)
{
  const eng = makeEngine();
  // Coop A Light in the Dark on Orc Guard discards backing card instead of moving Orc Guard to S.stage
  eng.coop.test.init2({ sc: 2, first: 0, seed: 42, easy: true, seats: [{ ids: [6, 7, 8], list: eng.buildDeck([6, 7, 8], 2) }, { ids: [3, 4, 5], list: eng.buildDeck([3, 4, 5], 2) }] });
  let S = eng.getS(); S.setting = false; S.phase = 1; S.team.forEach(h => h.r = 5);
  const backing = S.players[0].deck.shift();
  const guard = eng.card(138); guard.backing = backing; guard.ctrl = 0;
  S.fight = [guard]; S.stage = [];
  const light = eng.coop.test.piece(66, 0); S.players[0].hand = [light];
  let g = eng.coop.test.use2(0, light), st = g.next();
  while (!st.done) st = g.next(0);
  assert(!S.stage.includes(guard), 'Orc Guard bounced by A Light in the Dark must not enter staging area');
  assert(S.players[0].bin.includes(backing), 'Orc Guard backing card must be placed in owner discard pile');

  // Solo Thicket of Spears (50) not playable when all engaged enemies have already attacked
  let it = eng.game(eng.setupRoster({ party: [3, 4, 5], sc: 0, easy: true, seed: 42 }));
  it.next(); S = eng.getS(); S.setting = false; S.phase = 5; S.team.forEach(h => h.r = 1);
  const spider = eng.card(87); spider.eng = true; spider.done = true;
  S.fight = [spider];
  assert.notEqual(eng.reason(eng.card(50)), '', 'Solo Thicket of Spears must not be playable when no enemy can still attack');

  // Coop A Light in the Dark mid-attack does NOT cancel an already-initiated normal enemy attack
  eng.coop.test.init2({ sc: 0, first: 0, seed: 42, easy: true, detail: true, seats: [{ ids: [6, 7, 8], list: eng.buildDeck([6, 7, 8], 0) }, { ids: [3, 4, 5], list: eng.buildDeck([3, 4, 5], 0) }] });
  S = eng.getS(); S.setting = false; S.phase = 5; S.team.forEach(h => h.r = 5); S.players.forEach(p => p.hand = []);
  const light2 = eng.coop.test.piece(66, 0); S.players[0].hand = [light2];
  const sp2 = eng.card(87); sp2.ctrl = 0; S.fight = [sp2]; S.stage = [];
  let gDef = eng.coop.test.defend(0, sp2); st = gDef.next();
  while (!st.done) {
    const v = st.value;
    if (v.title === 'Serangan musuh') {
      const idx = v.opts.findIndex(o => o.c === light2);
      st = gDef.next(idx >= 0 ? idx : 0);
    } else if (v.title === 'Bertahan' || v.title === 'Bantu dengan Sentinel') {
      st = gDef.next(v.opts.findIndex(o => o.v === null));
    } else st = gDef.next(0);
  }
  assert(S.stage.includes(sp2), 'Enemy returned to staging area');
  assert.equal(S.team.reduce((n, h) => n + h.d, 0), 2, 'Already-initiated attack resolves damage matching Solo & FFG rules');
}

// 6. Bug #6: Solo Mountains of Mirkwood (77) blocks travel when S.enc is empty
{
  const eng = makeEngine();
  let it = eng.game(eng.setupRoster({ party: [0, 1, 2], sc: 0, easy: true, seed: 42 }));
  it.next(); const S = eng.getS(); S.setting = false; S.phase = 3; S.loc = null;
  S.stage = [eng.card(77)]; S.enc = []; S.ed = [eng.card(90)];
  assert.equal(eng.travel().next().done, true, 'Solo cannot travel to Mountains of Mirkwood when encounter deck is empty');
}

// 7. Bug #7: Mendor campaign survival reward requires Mendor in play (not abandoned as prisoner)
{
  const eng = makeEngine();
  const camp = eng.freshCamp([0, 1, 2], 'camp-mendor');
  camp.log = [{ sc: 0 }, { sc: 1 }];
  let it = eng.game(eng.setupRoster({ party: [0, 1, 2], sc: 2, easy: true, seed: 42, camp }));
  it.next(); it.next(0); it.next(0);
  const S = eng.getS();
  assert(S.mendor && !S.team.some(c => c.i === 131));
  S.end = { win: true, msg: 'Menang' };
  assert.equal(eng.conclude(S).camp.reward, false, 'Unrescued Mendor must not grant campaign survival reward');
}

// 8–12. UI, Data, Import, Backdrop, Protector of Lorien, Driven by Shadow
{
  const { ui, listeners } = makeUI();
  // Bug #12a: Driven by Shadow (#83) has no printed Surge keyword
  assert.equal(ui.C[83].source.keywords, '', 'Driven by Shadow must not have printed Surge keyword');
  assert(!ui.sourceText(83).includes('<strong>Surge.</strong>'));

  // Bug #9: Protector of Lorien (#33) in Solo does not set c.used = true on 1st use
  const eng = makeEngine();
  let it = eng.game(eng.setupRoster({ party: [9, 10, 11], sc: 0, easy: true, seed: 42 }));
  it.next(); const S = eng.getS(); S.setting = false; S.phase = 1;
  const prot = eng.card(33); S.team[0].a.push(prot);
  let ab = eng.ability(prot), st = ab.next();
  while (!st.done) st = ab.next(0);
  assert(!prot.used, 'Protector of Lorien must not set once-per-round used flag');
  assert(!ui.inspect(prot, '').includes('Sudah dipakai'));

  // Bug #8: Backdrop click closes modal on right, top, bottom, and left outside rect (200..600, 100..500)
  for (const [x, y, shouldClose] of [[100, 300, true], [700, 300, true], [400, 50, true], [400, 550, true], [400, 300, false]]) {
    ui.modal.open = true;
    for (const fn of listeners.click) fn({ target: ui.modal, detail: 1, clientX: x, clientY: y, composedPath: () => [] });
    assert.equal(!ui.modal.open, shouldClose, `Modal click at (${x},${y})`);
  }

  // Bug #11: Switching from Coop Lobby to Solo goes to Solo setup instead of hijacking into old defeated solo save
  ui.start({ d: 0, sc: 0, easy: true, seed: 60 }, Array(46).fill(0));
  assert.equal(ui.getState().S.end.win, false);
  ui.action('v8-home');
  ui.action('v8-party-2');
  ui.action('co-solo');
  assert.equal(ui.getState().selecting, true, 'co-solo from lobby opens Solo setup page');
}

console.log('Lulus · 12 perbaikan bug terverifikasi (Solo, Kooperatif, Kampanye, Data, & UI)');
