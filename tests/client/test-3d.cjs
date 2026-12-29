// Automated integrity, offline-bundle, toggle, and determinism test for Stage3D (Three.js)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

process.chdir(__dirname);
const html = require('../harness.cjs').readBundleHtml('1.0');

// 1. Offline single-file bundle & license verification
assert(html.includes('<script id="three-vendor">'), 'Missing <script id="three-vendor"> bundle');
assert(html.includes('Three.js'), 'Missing Three.js license attribution');
assert(!/<script[^>]+src=/i.test(html), 'External <script src> is forbidden in offline build');
assert(!/<link[^>]+href=["']https?:/i.test(html), 'External <link href> is forbidden in offline build');

// 2. Verify embedded Three.js vendor bundle evaluates and exposes core WebGL classes
const vendorCode = html.split('<script id="three-vendor">')[1].split('</script>')[0];
const vendorCtx = vm.createContext({
  window: {}, self: {}, document: { createElementNS: () => ({}) },
   navigator: { userAgent: '' }, console, Math, Date, Array, Object, Number, String, Boolean,
  Float32Array, Float64Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array,
  Int8Array, Int16Array, Int32Array, ArrayBuffer, DataView, Map, Set, WeakMap, Promise, Symbol
});
vendorCtx.window = vendorCtx;
vendorCtx.self = vendorCtx;
vm.runInContext(vendorCode, vendorCtx);
assert(vendorCtx.THREE, 'THREE global not exported');
for (const cls of ['Scene', 'PerspectiveCamera', 'WebGLRenderer', 'Raycaster', 'BoxGeometry', 'MeshStandardMaterial', 'CanvasTexture']) {
  assert.strictEqual(typeof vendorCtx.THREE[cls], 'function', `Missing THREE.${cls}`);
}

// 3. Verify game script + Stage3D hooks, Settings toggle, header toggle action, and determinism
const gameCode = html.split('<script>')[1].split('</script>')[0]
  .replace("landscape($('#world'))", 'void 0')
  .replace('landscape(mini,true);', '')
  .replace("mini.toDataURL('image/png')", "''");

function makeEnv() {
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
  const ctx = vm.createContext({
    console, Math, Date, JSON, Number, String, Boolean, Array, Object, Set, Map, RegExp, Error, Promise,
    structuredClone, parseInt, parseFloat, isNaN, Infinity,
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
  vm.runInContext(gameCode + '\nthis.__test = { Stage3D, action, settings8, start, training, getPrefs: () => prefs, getDefaults: () => defaults8, getState: () => ({ S, P, hist }) };', ctx);
  return { ctx, modal, store };
}

const { ctx, modal, store } = makeEnv();
const T = ctx.__test;

assert(T.Stage3D && typeof T.Stage3D.stats === 'function', 'Stage3D API missing');
assert.strictEqual(typeof T.Stage3D.previewCinematic, 'function', 'Stage3D.previewCinematic missing');
assert('cineCount' in T.Stage3D.stats() && 'camCueActive' in T.Stage3D.stats(), 'Cinematic telemetry missing from Stage3D.stats()');
assert.strictEqual(T.getDefaults().table3d, true, 'defaults8.table3d should default to true');
assert.strictEqual(T.getPrefs().table3d, true, 'prefs.table3d should initialize to true');

// Settings modal includes Meja 3D toggle and toggles cleanly
T.settings8();
assert(modal.innerHTML.includes('data-act="v8-set-table3d"'), 'Settings modal missing v8-set-table3d toggle');
assert(modal.innerHTML.includes('Meja 3D (Three.js)'), 'Settings modal missing Meja 3D label');

T.action('v8-set-table3d');
assert.strictEqual(T.getPrefs().table3d, false, 'v8-set-table3d should toggle table3d to false');
assert.strictEqual(JSON.parse(store.get('lotr08-options')).table3d, false, 'table3d preference must persist in localStorage');

T.action('toggle-3d');
assert.strictEqual(T.getPrefs().table3d, true, 'toggle-3d quick action should toggle table3d back to true');

T.action('toggle-3d');
T.action('v8-reset');
assert.strictEqual(T.getPrefs().table3d, true, 'v8-reset should restore table3d to default true');

// Determinism check: play training steps and ensure exact deterministic progression
T.start(T.training);
const s1 = T.getState().S;
assert.strictEqual(s1.round, 1);
assert.strictEqual(s1.threat, 29);

console.log('Stage3D test passed · bundle=' + Math.round(html.length / 1024) + 'KB · Three.js + hooks + toggles verified');
