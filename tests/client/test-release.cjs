// Exercise the actual two shipped scripts in independent contexts, sharing only
// what the application wrote to its browser storage.
const assert = require('node:assert/strict');
const fs = require('node:fs');

function browserNode() {
  return {
    value: '', style: {setProperty() {}},
    classList: {add() {}, remove() {}, toggle() {}},
    setAttribute() {}, addEventListener() {}, focus() {},
    querySelector: () => null, querySelectorAll: () => [],
    close() { this.open = false }, showModal() { this.open = true },
    toDataURL: () => ''
  };
}

function storage(entries) {
  const values = new Map(entries);
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
    key: index => [...values.keys()][index],
    get length() { return values.size },
    snapshot: () => [...values]
  };
}

function build(version) {
  const html = require('../harness.cjs').readBundleHtml(version);
  const source = html.split('<script>')[1].split('</script>')[0]
    .replace("landscape($('#world'))", "void 0")
    .replace('landscape(mini,true)', 'void 0');
  const run = new Function('localStorage','document','window','Math',source + `
    return {
      action, startDuo, start, dbRead, app, modal, localStorage,
      get state() { return S },
      get prompt() { return P },
      get locked() { return seenBy === null && cache.size === 0 },
      get preparation() { return lobby },
      get roster() { return buildState },
      get files() { return saveRows },
      get editor() { return ed },
      get settings() { return prefs },
      verifyTrioDecks() {
        let count = 0;
        for (let a=0;a<10;a++) for (let b=a+1;b<11;b++) for (let c=b+1;c<12;c++) {
          for(let sc=0;sc<3;sc++) {
            const ids = [a,b,c];
            const cards = buildDeck(ids,sc);
            if(!deckStatus(ids,cards).ready) throw Error('Invalid deck '+ids+' / '+sc);
            count++
          }
        }
        return count
      },
      exportSolo() { return encodeCampaign(campaignCopies()[0]) },
      importSolo(data) { resumeStory(readCampaign(data)) },
      position() {
        return JSON.stringify([S, P, rest, restDraft, lobby?.previous && selecting ? lobby : null])
      },
      soloCampaign(seed) {
        start(setupRoster({party:trios[4], build:'preset', sc:0, easy:true, seed,
          camp:freshCamp(trios[4],'solo-test')}))
      },
      nextChapter(seed) {
        if (rest) start(nextConfig(rest, seed));
        else {
          action('co-start');
          startDuo({...coConfig, seed})
        }
      },
      choose(k) {
        if (!P?.opts[k]) throw Error('Invalid choice '+k+' at '+P?.title);
        if (duoPlaying && seenBy === null) action('co-open');
        action((duoPlaying?'co-do-':'o')+k);
        if (modal.open && /Periksa permainan|Periksa kampanye/.test(modal.innerHTML))
          throw Error(modal.innerHTML.slice(0,400))
      },
      lessonStep() {
        if (duoPlaying) {
          if (seenBy===null) action('co-open');
          action('co-do-'+nextLesson().k);
        } else action('doLesson')
      }
    }`);
  return (entries,initialSeed=417) => {
    // Provide reproducible browser randomness for the game's new-session seed and IDs.
    let state = initialSeed;
    const math = Object.create(Math);
    math.random = () => {
      state = (Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296
    };
    const nodes = new Map();
    const document = {
      body: browserNode(), documentElement: browserNode(), createElement: browserNode,
      querySelectorAll: () => [], addEventListener() {},
      querySelector(name) {
        if (!nodes.has(name)) nodes.set(name, browserNode());
        return nodes.get(name)
      }
    };
    return run(storage(entries), document, {scrollTo() {}, addEventListener() {}}, math)
  };
}

const legacyV09 = fs.existsSync('dist/LOTR-v0.9.html') ? build('0.9') : null;
const oldGame = build('1.0');
const newGame = build('1.0');
let restored = 0;
function compare(before, after, label) {
  const original = before.position();
  const current = after.position();
  if (original !== current) {
    let i = 0;
    while (original[i] === current[i]) i++;
    assert.fail(label+' at '+i+'\n'+original.slice(i-40,i+100)+'\n'+current.slice(i-40,i+100))
  }
}
function loadOld(original, label, copy = false) {
  const current = newGame(original.localStorage.snapshot());
  current.action('v8-files');
  const index = current.files.findIndex(file => !!file.copy === copy);
  assert(index >= 0, label+' missing');
  current.action('v8-load-'+index);
  assert(!current.modal.innerHTML.includes('Sesi tidak bisa dimuat'), label);
  compare(original, current, label);
  if (current.state.players && !current.preparation?.previous) {
    assert(current.locked, label+' leaked a hand');
    assert(!current.app.innerHTML.includes('data-u='))
  }
  restored++;
  return current
}

function testCampaign(players) {
  const routes = require('../harness.cjs').loadRoutes(players);
  const original = oldGame();
  if (players===1) original.soloCampaign(routes[0].seed);
  else original.startDuo(structuredClone(routes[0].config));
  for (const [chapter, route] of routes.entries()) {
    const name = 'Campaign '+players+'P '+(chapter+1);
    if (chapter) original.nextChapter(route.seed ?? route.config.seed);
    const pivot = Math.floor(route.seq.length/2);
    for (const k of route.seq.slice(0, pivot)) original.choose(k);
    const current = loadOld(original,name+' midway');
    for (const k of route.seq.slice(pivot)) {
      original.choose(k);
      current.choose(k)
    }
    compare(original,current,name+' finish');
    assert.equal(current.state.end?.win,true,name);
    if (players===1 || chapter<2) {
      const advance = players===1 ? 'jr-next' : 'co-next';
      original.action(advance);
      current.action(advance);
      compare(original,current,name+' next');
      loadOld(original,name+' camp');
      if (players===1) {
        const backup = JSON.parse(JSON.stringify(original.exportSolo()));
        const fresh = newGame();
        fresh.importSolo(backup);
        assert.deepEqual(fresh.exportSolo(),backup);
        restored++
      }
      if (players===1 && chapter===0) {
        original.action('jr-edit');
        original.action('db-minus72');
        const draft = loadOld(original,'Solo deck draft');
        assert.equal(draft.editor.list.length,49);
        original.action('db-plus72');
        original.action('db-use')
      }
    }
  }
  console.log('Campaign wins',players,'players',routes.map(r=>r.seq.length))
}

function testLessons(players) {
  const original = oldGame();
  original.action(players===1?'v8-practice':'v8-lesson-'+players);
  for (let i=0;i<7;i++) original.lessonStep();
  const current = loadOld(original,'Practice '+players);
  const total = {1:25,3:45,4:54}[players];
  for (let i=7;i<total;i++) {
    original.lessonStep();
    current.lessonStep()
  }
  compare(original,current,'Practice finish '+players);
  if (players>1) current.choose(0);
  assert.equal(current.state.round,2)
}

function testStandalone(players, scenario, easy, detailed) {
  const label = ['Single',players,scenario,easy,detailed].join(' ');
  const seed = players*1000+scenario*100+Number(easy)*10+Number(detailed);
  const original = oldGame([],seed);
  original.action('v8-party-'+players);
  const setup = players===1
    ? ['recommended','forward','scenario'+scenario,'easyMode'+Number(!easy),
       'timing'+Number(detailed),'forward','forward']
    : ['co-scenario-'+scenario,'co-level-'+Number(!easy),'co-detail-'+Number(detailed),'co-start'];
  for (const step of setup) original.action(step);
  assert.equal(original.state.sc,scenario);
  assert.equal(original.state.easy,easy);
  assert.equal(!!original.state.cfg.detail,detailed);
  for (let i=0;i<5&&!original.state.end;i++) original.choose(0);
  const current = loadOld(original,label);
  if (!original.state.end) {
    original.choose(0);
    current.choose(0);
    compare(original,current,label+' next decision')
  }
  let count = 0;
  while (!current.state.end && count++ < 800) {
    // Choosing an enemy then confirming an empty attack would reopen the same menu.
    const prompt = current.prompt;
    const skip = prompt.title==='Pilih musuh' ? prompt.opts.findIndex(o=>!o.c) : -1;
    const k = skip < 0 ? 0 : skip;
    current.choose(k);
    original.choose(k)
  }
  assert(current.state.end,label+' failed to finish');
  compare(original,current,label+' outcome');
  assert.match(current.modal.innerHTML+current.app.innerHTML,/Kalah|Menang/);
}

function testMenu(players,campaign) {
  const game = newGame();
  const mode = campaign?'story':'single';
  const party = campaign?'camp':'party';
  for (const link of ['play',mode,party+'-'+players]) {
    assert(game.app.innerHTML.includes('data-act="v8-'+link+'"') ||
           game.modal.innerHTML.includes('data-act="v8-'+link+'"'),link);
    game.action('v8-'+link)
  }
  if (players===1) {
    assert.equal(game.roster.sc,campaign?3:0);
    for (const step of ['recommended','forward','forward','forward']) game.action(step)
  } else {
    assert.equal(game.preparation.seats.length,players);
    game.action('co-start')
  }
  assert.equal(!!game.state.cfg.camp,campaign);
  assert.equal(game.state.sc,0)
}

function testCopiesAndSettings() {
  const old = oldGame();
  for (const step of ['v8-prefs','v8-set-contrast','v8-set-motion','v8-set-sfx','close',
    'v8-party-1','recommended','forward','forward','db-edit','db-save','db-use','forward']) old.action(step);
  assert.equal(old.dbRead().length,1);
  old.choose(0);
  old.action('v8-snapshot');
  const current = loadOld(old,'Custom deck copy',true);
  assert.deepEqual(current.settings,old.settings);
  assert.deepEqual(current.dbRead(),old.dbRead());
  const savedCopy = current.localStorage.snapshot().find(([key])=>key.startsWith('lotr08-copy-'));
  current.choose(0);
  assert.equal(current.localStorage.getItem(savedCopy[0]),savedCopy[1]);

  const coop = oldGame();
  coop.action('v8-party-4');
  coop.action('co-start');
  coop.choose(0);
  coop.action('v8-snapshot');
  const copy = newGame(coop.localStorage.snapshot());
  copy.action('v8-files');
  copy.action('v8-load-'+copy.files.findIndex(f=>f.copy));
  assert.notEqual(copy.state.cfg.id,coop.state.cfg.id);
  assert(copy.locked);
  assert.deepEqual(copy.state.players,coop.state.players);
  assert.deepEqual(copy.prompt,coop.prompt);
  restored++;
}

function testResultAndInvalidSave() {
  const old = oldGame();
  old.start({d:0,sc:0,easy:true,seed:60},Array(46).fill(0));
  const current = loadOld(old,'Defeated solo player');
  assert.equal(current.state.end.win,false);
  assert.match(current.modal.innerHTML,/Kalah/);
  for (const update of [{hist:undefined},{hist:[]},{phase:0},{win:true}]) {
    const entries = old.localStorage.snapshot();
    const slot = entries.find(([k])=>k==='lotr-solo-v08');
    slot[1] = JSON.stringify({...JSON.parse(slot[1]),...update});
    const game = newGame(entries);
    game.action('v8-files');
    game.action('v8-load-0');
    assert.match(game.modal.innerHTML,/Sesi tidak bisa dimuat/);
    assert.equal(game.localStorage.getItem(slot[0]),slot[1]);
  }
}

function testDeckOptions() {
  const game = newGame();
  const total = game.verifyTrioDecks();
  assert.equal(total,660);
  for (let i=0; i<6; i++) {
    for (const step of ['v8-party-1','preset'+i,'forward','forward','forward']) game.action(step);
    assert.equal(game.state.cfg.build,'preset');
    assert.equal(game.state.deck.length+game.state.hand.length,i<4?47:50);
    game.action('v8-home')
  }
  console.log('Auto decks',total,'presets',6)
}

function testLegacyV09() {
  if (!legacyV09) return;
  const snap = g => {
    const s = g.state, p = g.prompt;
    return JSON.stringify({
      seed: s.seed, round: s.round, phase: s.phase, threat: s.threat, progress: s.progress, q: s.q,
      loc: s.loc ? [s.loc.i, s.loc.p] : null,
      team: s.team.map(c => [c.i, c.r, c.d, c.t, c.q, c.a.map(a => a.i)]),
      stage: s.stage.map(c => [c.i, c.d, c.p]),
      fight: s.fight.map(c => [c.i, c.d, c.sh.length]),
      hand: s.players ? s.players.map(pl => pl.hand.map(c => c.i)) : s.hand.map(c => c.i),
      prompt: [p?.title, p?.mode, p?.opts?.length]
    });
  };
  // Verify v0.9 solo campaign, 2P campaign, and practice saves load cleanly into v1.0
  for (const players of [1, 2]) {
    const routes = require('../harness.cjs').loadRoutes(players);
    const v09 = legacyV09();
    if (players===1) v09.soloCampaign(routes[0].seed);
    else v09.startDuo(structuredClone(routes[0].config));
    for (const k of routes[0].seq.slice(0, 25)) v09.choose(k);
    const v10 = newGame(v09.localStorage.snapshot());
    v10.action('v8-files');
    v10.action('v8-load-0');
    assert(!v10.modal.innerHTML.includes('Sesi tidak bisa dimuat'), 'v0.9 migration '+players+'P');
    assert.equal(snap(v09), snap(v10), 'v0.9 state parity '+players+'P');
    restored++
  }
}

testCopiesAndSettings();
testResultAndInvalidSave();
testDeckOptions();
testLegacyV09();

for (const players of [1,2,3,4]) {
  testMenu(players,false);
  testMenu(players,true);
  if (players!==2) testLessons(players);
  testCampaign(players);
  for (const scenario of [0,1,2]) {
    for (const easy of [true,false]) {
      for (const detailed of [true,false]) testStandalone(players,scenario,easy,detailed)
    }
  }
}
console.log('v0.9 → v1.0',restored,'restores passed');
