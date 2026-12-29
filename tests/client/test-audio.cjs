// Automated verification for embedded 32-file MP3 offline audio bank & AudioEngine hooks
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

process.chdir(__dirname);
const html = require('../harness.cjs').readBundleHtml('1.0');

// 1. Verify <script id="audio-bank"> exists and holds all 32 expected MP3 tracks
assert(html.includes('<script id="audio-bank">'), 'Missing <script id="audio-bank"> block');
const bankCode = html.split('<script id="audio-bank">')[1].split('</script>')[0];
const bankCtx = vm.createContext({ window: {} });
vm.runInContext(bankCode, bankCtx);
const bank = bankCtx.window.__AUDIO_BANK;
assert(bank && typeof bank === 'object', '__AUDIO_BANK not exported');

const expected = [
  'title_theme', 'mirkwood_bgm', 'anduin_bgm', 'dol_guldur_bgm', 'combat_bgm',
  'amb_mirkwood', 'amb_anduin', 'amb_dol_guldur',
  'card_draw', 'card_play', 'card_hover', 'coin_resource', 'threat_up', 'reveal_encounter',
  'attack_melee', 'attack_ranged', 'defend_shield', 'damage_hit', 'enemy_defeated',
  'shadow_reveal', 'enemy_engage', 'heal_magic', 'event_ability',
  'travel_location', 'explore_location', 'quest_advance', 'round_refresh', 'handoff_open',
  'victory_fanfare', 'defeat_horn', 'ui_click', 'ui_save'
];
for (const k of expected) {
  assert(typeof bank[k] === 'string' && bank[k].length > 100, `Missing or empty MP3 in audio bank: ${k}`);
}
assert.strictEqual(Object.keys(bank).length, 32, 'Expected exactly 32 MP3 files in __AUDIO_BANK');

// 2. Verify AudioEngine tracks, Settings ambience toggle, and combat BGM switching
const gameCode = html.split('<script>')[1].split('</script>')[0]
  .replace("landscape($('#world'))", 'void 0')
  .replace('landscape(mini,true);', '')
  .replace("mini.toDataURL('image/png')", "''");

const store = new Map();
function node(tag = 'div') {
  return {
    tagName: tag.toUpperCase(), id: '', className: '', innerHTML: '', textContent: '', value: '',
    hidden: false, open: false, scrollTop: 0, scrollLeft: 0, clientWidth: 1200, scrollWidth: 1200,
    dataset: {}, style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, setAttribute() {}, removeAttribute() {},
    showModal() { this.open = true; }, close() { this.open = false; },
    focus() {}, scrollIntoView() {}, append() {}, prepend() {}, remove() {},
    closest: () => null, querySelector: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 })
  };
}
const app = node('div'), modal = node('dialog'), tip = node('aside'), world = node('canvas');
const document = {
  body: node('body'), documentElement: node('html'), hidden: false, activeElement: app,
  createElement: t => node(t), addEventListener() {},
  querySelector: s => ({ '#app': app, '#modal': modal, '#tip': tip, '#world': world }[s] || null),
  querySelectorAll: () => []
};
const localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  key: i => [...store.keys()][i] ?? null,
  get length() { return store.size; }
};
const createdAudios = [];
class FakeAudio {
  constructor(url) { this.url = url; this.loop = false; this.volume = 1; this.paused = true; createdAudios.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}
const ctx = vm.createContext({
  console, Math, Date, JSON, Number, String, Boolean, Array, Object, Set, Map, RegExp, Error, Promise,
  Uint8Array, structuredClone, parseInt, parseFloat, isNaN, Infinity,
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  Blob: class { constructor(p, o) { this.parts = p; this.type = o?.type; } },
  URL: { createObjectURL: () => 'blob:fake-mp3' },
  Audio: FakeAudio,
  setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  performance: { now: () => 0 },
  document, localStorage, app, modal, tip,
  addEventListener() {}, removeEventListener() {},
  innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1,
  scrollTo() {}, matchMedia: () => ({ matches: false }),
  AudioContext: function () { throw Error('headless'); }
});
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.window.__AUDIO_BANK = bank;

vm.runInContext(gameCode + '\nthis.__audioTest = { AudioEngine, action, settings8, start, training, setupRoster, clear8, getS: () => S, getPrefs: () => prefs };', ctx);
const T = ctx.__audioTest;

assert.strictEqual(T.AudioEngine.stats().loaded, 32);
assert.strictEqual(T.AudioEngine.stats().music, 'title_theme');
assert.strictEqual(T.getPrefs().music, true);
assert.strictEqual(T.getPrefs().ambience, true);

// Settings includes Ambience toggle and toggles cleanly
T.settings8();
assert(modal.innerHTML.includes('data-act="v8-set-ambience"'), 'Settings modal missing Ambience toggle');
T.action('v8-set-ambience');
assert.strictEqual(T.getPrefs().ambience, false);
T.action('v8-set-ambience');
assert.strictEqual(T.getPrefs().ambience, true);

// Scenario BGM & Ambience switching + Combat BGM crossfade
T.clear8();
T.start(T.training);
assert.strictEqual(T.AudioEngine.stats().music, 'mirkwood_bgm');
assert.strictEqual(T.AudioEngine.stats().ambience, 'amb_mirkwood');

// Combat phase with engaged enemy switches to combat_bgm
T.getS().phase = 5;
T.getS().fight.push({ u: 1, name: 'Spider' });
T.AudioEngine.syncAmbienceAndMusic();
assert.strictEqual(T.AudioEngine.stats().music, 'combat_bgm');

// Anduin & Dol Guldur tracks
T.clear8();
T.start(T.setupRoster({ party: [0, 3, 6], build: 'auto', sc: 1, easy: true, detail: false, seed: 101 }));
assert.strictEqual(T.AudioEngine.stats().music, 'anduin_bgm');
assert.strictEqual(T.AudioEngine.stats().ambience, 'amb_anduin');

T.clear8();
T.start(T.setupRoster({ party: [0, 4, 8], build: 'auto', sc: 2, easy: true, detail: false, seed: 202 }));
assert.strictEqual(T.AudioEngine.stats().music, 'dol_guldur_bgm');
assert.strictEqual(T.AudioEngine.stats().ambience, 'amb_dol_guldur');

console.log('AudioEngine test passed · 32 MP3s embedded · Title/Mirkwood/Anduin/Dol Guldur/Combat + Ambience verified');
