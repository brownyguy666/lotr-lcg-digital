// Three.js 3D Middle-earth Tabletop & Live Animation Engine
// Pure presentation layer: reads S and P without mutating game state, cache, or PRNG seed.
paths.cube8 = 'M12 2 3 7v10l9 5 9-5V7Zm0 10L3 7m9 5 9-5m-9 5v10';

const Stage3D = (() => {
  const hasThree = typeof THREE !== 'undefined' && typeof window !== 'undefined' && typeof document !== 'undefined';
  let ready = false, renderer, scene, camera, raycaster, pointer;
  let tableGroup, boardGroup, fxGroup, envGroup, waterMesh, prisonCage, tableTopMat;
  let scenarioProps = [], locFx = {}, brazierFlames = [], wispNodes = [], reedNodes = [];
  let ambientLight, keyLight, rimLight, torchA, torchB, dawnLight, locLight, cineLight;
  let motes, moteData = [], moteDriftX = 0;
  let actors = new Map(); // key -> CardActor
  let zoneActors = new Map(); // key -> Mesh/Group (quest, dial, playerDeck, encDeck, etc.)
  let clickables = [];
  let hoveredHit = null, focusedUid = null;
  let camPreset = 0; // 0: Meja, 1: Dekat, 2: Atas
  let userZoom = 1, userPanX = 0, userPanZ = 0;
  let isDragging = false, dragMoved = false, dragStart = [0, 0], panStart = [userPanX, userPanZ];
  let activePointers = new Map(), pinchStartDist = 0, pinchStartZoom = 1, pinchMid = [0, 0], pinchPanStart = [0, 0];
  let longPressTimer = 0, suppressNextClick = false, lastTapTime = 0, lastTapPos = [0, 0];
  let hudFolded = false;
  let mouseNDC = [0, 0], pointerClient = [0, 0];
  let camPos = null, camLook = null, targetCamPos = null, targetCamLook = null, camCue = null;
  let shakeTime = 0, shakeAmp = 0, activeTheme = -1, activeLocId = -1;
  let activeAnims = [], particles = [], shockwaves = [], floatLabels = [];
  let lastTime = 0, rafId = 0, hudBar = null;
  let texCache = new Map(), portraitImgs = new Map(), portraitUrls = new Map(), arenaImgs = new Map(), arenaUrls = new Map(), arenaTableTex = new Map();
  let fallbackTableMap = null, backPlayerTex = null, backEncTex = null, edgeMat = null;
  let prevZones = new Map(); // uid -> 'deck'|'enc'|'hand'|'stage'|'fight'|'team'|'loc'
  let prevBoardActive = false, prevTrappedUids = new Set(), prevHandCards = new Map(), cineCount = 0;
  let lastV2Projection = null;

  const BOSS_CONFIG = {
    93:  { color: 0xff4b24, label: '⚔ Hill Troll', accent: '#ff9c75', shake: 0.25 },
    109: { color: 0x9b3dff, label: '👁 Nazgûl of Dol Guldur', accent: '#e0b3ff', shake: 0.28 },
    75:  { color: 0x52ff8b, label: "🕷 Ungoliant's Spawn", accent: '#9effbe', shake: 0.23 },
    135: { color: 0x52ff8b, label: "🕷 Ungoliant's Swarm", accent: '#9effbe', shake: 0.23 },
    81:  { color: 0xff622e, label: '⚔ Chieftain Ufthak', accent: '#ffae85', shake: 0.2 },
    74:  { color: 0xffb833, label: '⚔ Hummerhorns', accent: '#ffe08a', shake: 0.19 },
    157: { color: 0xff6b2b, label: '🔥 Goblin Troop', accent: '#ffb380', shake: 0.24 },
    165: { color: 0x2ef2c2, label: '👑 Goblin Chieftain', accent: '#a8ffe8', shake: 0.27 },
    168: { color: 0xff4029, label: '🪨 Great Cave-troll', accent: '#ff9e8f', shake: 0.26 },
    409: { color: 0xff5a2e, label: '⚔ Orc War Party', accent: '#ffad8f', shake: 0.24 },
    425: { color: 0x9b4dff, label: '💀 Thaurdir', accent: '#dec2ff', shake: 0.27 },
    460: { color: 0xff9436, label: '🐺 Pack Leader', accent: '#ffd0a3', shake: 0.23 },
    471: { color: 0xd94638, label: '⛓ Jailor Gornákh', accent: '#ffb3ab', shake: 0.25 },
    501: { color: 0x8f3dff, label: '💀 Thaurdir · Rhudaur', accent: '#d8b5ff', shake: 0.27 },
    515: { color: 0xb030ff, label: '👑 Thaurdir · Captain', accent: '#e6b8ff', shake: 0.28 },
    407: { color: 0xff2b55, label: '🔥 Thaurdir · Champion', accent: '#ff9eb2', shake: 0.30 },
    527: { color: 0x7a1cff, label: '👁 Daechanar', accent: '#d9a8ff', shake: 0.30 }
  };
  const RELIC_CONFIG = {
    19:  { color: 0xffd766, label: '✦ Steward of Gondor', accent: '#fff0b3' },
    20:  { color: 0x6ce8ff, label: "✦ Celebrían's Stone", accent: '#c2f5ff' },
    56:  { color: 0xff8a47, label: '✦ Horn of Gondor', accent: '#ffd0a8' },
    71:  { color: 0x80d4ff, label: '✦ Unexpected Courage', accent: '#d1f0ff' },
    167: { color: 0xffb84d, label: '🔥 Cave Torch', accent: '#ffe0a3' },
    202: { color: 0xffc857, label: '👑 King Under the Mountain', accent: '#ffebb3' },
    217: { color: 0xffe066, label: '💍 Magic Ring', accent: '#fff4c2' },
    231: { color: 0x9ef0ff, label: '💍 Nenya', accent: '#d6f9ff' },
    244: { color: 0x7ab8ff, label: '💍 Vilya', accent: '#cfe4ff' },
    287: { color: 0xff9b4a, label: '🐎 Firefoot', accent: '#ffd6b0' },
    289: { color: 0xff5a47, label: '🏹 The Red Arrow', accent: '#ffb5ab' },
    317: { color: 0xd9b8ff, label: '⚔ Sword of Númenor', accent: '#f0e0ff' },
    332: { color: 0xff8052, label: '🔱 Elven Spear', accent: '#ffc4ad' },
    347: { color: 0x80e0ff, label: '🎵 Silver Harp', accent: '#d6f5ff' },
    348: { color: 0xffe484, label: '✦ Star Brooch', accent: '#fff4c7' },
    372: { color: 0xffe999, label: '🌟 Favor of the Valar', accent: '#fff6d1' },
    373: { color: 0xffc866, label: '👑 Sword-thain', accent: '#ffebb8' },
    540: { color: 0x88e6ff, label: '✦ Ranger of the North', accent: '#d1f6ff' },
    565: { color: 0xffcc66, label: '⚔ Troll-bane', accent: '#ffebba' },
    569: { color: 0x99d6ff, label: '🗡 Ancient Blade', accent: '#d6efff' },
    575: { color: 0xff884d, label: '👑 Champion of Arnor', accent: '#ffd4bd' }
  };
  const ICONIC_EVENTS = { 48: 'feint', 64: 'testofwill', 24: 'sneak', 40: 'search', 41: 'hospitality' };

  const heroCropY = {
    0: .13, 1: .12, 2: .15, 3: .15, 4: .21, 5: .19, 6: .18, 7: .15, 8: .48, 9: .16, 10: .18, 11: .23,
    12: .22, 13: .20, 14: .28, 15: .30, 16: .32, 17: .30, 18: .30, 19: .66, 20: .48, 21: .24, 22: .44, 23: .38, 24: .45, 25: .42, 26: .48,
    27: .44, 28: .46, 29: .24, 30: .36, 31: .30, 32: .36, 33: .28, 34: .68, 35: .44, 36: .42, 37: .68, 38: .32, 39: .56, 40: .46, 41: .54,
    42: .26, 43: .26, 44: .30, 45: .24, 46: .38, 47: .46, 48: .40,
    72: .22, 87: .44, 90: .52, 93: .36, 109: .36
  };
  const realmNames = [
    'Hutan Mirkwood', 'Sungai Anduin', 'Benteng Dol Guldur', 'Reruntuhan Sumpah · Mirkwood', 'Gua Nibin-dûm',
    'Hutan Chetwood', 'Bukit Weather Hills', 'Reruntuhan Fornost · Deadmen’s Dike', 'Gurun Eriador',
    'Penjara Mount Gram', 'Pegunungan Ettenmoors', 'Reruntuhan Rhudaur', 'Medan Perang Carn Dûm', 'Alam Kegelapan · Dread Realm'
  ];
  const locationFxMap = {
    76:  { name: 'Great Forest Web', tag: 'Jaring Raksasa', fog: 0x08171c, fogD: 0.025, amb: 0x80a6ab, ambI: 0.9, key: 0xdff5ff, keyI: 1.55, rim: 0x7ef2ff, rimI: 1.15, mote: 0xd8f8ff, fx: 'web', tint: 0x8be8ff, tintOp: 0.14, drift: 0 },
    77:  { name: 'Mountains of Mirkwood', tag: 'Puncak Berkabut', fog: 0x0b1824, fogD: 0.029, amb: 0x7a96ad, ambI: 0.9, key: 0xd9e8ff, keyI: 1.5, rim: 0x6ea8e8, rimI: 1.1, mote: 0xcbe2ff, fx: 'crag', tint: 0x6995cc, tintOp: 0.12, drift: 0.35 },
    85:  { name: "Necromancer's Pass", tag: 'Kabut Gelap', fog: 0x140a1a, fogD: 0.031, amb: 0x82659c, ambI: 0.8, key: 0xdcb8ff, keyI: 1.25, rim: 0xc24dff, rimI: 1.25, mote: 0xd48cff, fx: 'necro', tint: 0x8a2be2, tintOp: 0.18, drift: 0 },
    86:  { name: 'Enchanted Stream', tag: 'Sungai Tersihir', fog: 0x061f26, fogD: 0.027, amb: 0x6ac7c9, ambI: 1.0, key: 0xc9fff8, keyI: 1.65, rim: 0x42f5e6, rimI: 1.35, mote: 0x75fff3, fx: 'stream', tint: 0x2de0d0, tintOp: 0.18, drift: 0.45 },
    90:  { name: 'Old Forest Road', tag: 'Jalan Lentera', fog: 0x0b1c17, fogD: 0.021, amb: 0x9fc298, ambI: 1.05, key: 0xffe9b5, keyI: 1.95, rim: 0x82e6a8, rimI: 0.95, mote: 0xffe894, fx: 'road', tint: 0xffd269, tintOp: 0.13, drift: 0 },
    91:  { name: 'Forest Gate', tag: 'Gerbang Fajar', fog: 0x0d211d, fogD: 0.019, amb: 0xa6ccb5, ambI: 1.12, key: 0xfff2cc, keyI: 2.05, rim: 0x99f2c8, rimI: 1.1, mote: 0xfff3b8, fx: 'gate', tint: 0xffe799, tintOp: 0.14, drift: 0 },
    98:  { name: 'The Brown Lands', tag: 'Debu Gersang', fog: 0x241910, fogD: 0.027, amb: 0xb5916b, ambI: 0.95, key: 0xffcfa1, keyI: 1.75, rim: 0xd98a4a, rimI: 0.95, mote: 0xffba73, fx: 'dust', tint: 0xc47b3b, tintOp: 0.17, drift: 1.45 },
    99:  { name: 'The East Bight', tag: 'Angin Timur', fog: 0x1a1c12, fogD: 0.024, amb: 0xa8ab80, ambI: 0.98, key: 0xffe4ad, keyI: 1.8, rim: 0x9dc278, rimI: 0.9, mote: 0xe6e09a, fx: 'dust', tint: 0x9ca653, tintOp: 0.12, drift: 1.1 },
    102: { name: 'Banks of the Anduin', tag: 'Arus Sungai', fog: 0x0a2233, fogD: 0.02, amb: 0x99cde6, ambI: 1.12, key: 0xfff0cc, keyI: 2.05, rim: 0x5cd6ff, rimI: 1.25, mote: 0xbef0ff, fx: 'banks', tint: 0x47bfff, tintOp: 0.14, drift: 0.65 },
    103: { name: 'Gladden Fields', tag: 'Rawa Berkabut', fog: 0x0c1f1e, fogD: 0.03, amb: 0x7cb0a1, ambI: 0.92, key: 0xdaf2c2, keyI: 1.48, rim: 0x70f0b4, rimI: 1.2, mote: 0x9effc8, fx: 'wisp', tint: 0x45bf94, tintOp: 0.18, drift: 0.2 },
    113: { name: 'Endless Caverns', tag: 'Gua Gelap', fog: 0x05080f, fogD: 0.034, amb: 0x566c85, ambI: 0.68, key: 0x9ebef0, keyI: 1.05, rim: 0x43d9a8, rimI: 1.0, mote: 0x70ffd2, fx: 'cavern', tint: 0x267363, tintOp: 0.16, drift: 0 },
    114: { name: 'Tower Gate', tag: 'Gerbang Api', fog: 0x170808, fogD: 0.028, amb: 0x9c6556, ambI: 0.82, key: 0xffb68a, keyI: 1.45, rim: 0xff522e, rimI: 1.25, mote: 0xff7538, fx: 'alarm', tint: 0xff4b26, tintOp: 0.19, drift: 0 },
    148: { name: 'The Eaves of Mirkwood', tag: 'Tepi Hutan Terbakar', fog: 0x1a120a, fogD: 0.025, amb: 0xb08b63, ambI: 0.96, key: 0xffd7a1, keyI: 1.75, rim: 0xff8036, rimI: 1.1, mote: 0xffb36b, fx: 'alarm', tint: 0xd96b27, tintOp: 0.15, drift: 0.4 },
    149: { name: 'Tangled Grove', tag: 'Belukar Akar', fog: 0x0a1c15, fogD: 0.028, amb: 0x7ba88a, ambI: 0.9, key: 0xdcf2cc, keyI: 1.5, rim: 0x5cd69a, rimI: 1.05, mote: 0xb3ffc8, fx: 'wisp', tint: 0x3da873, tintOp: 0.14, drift: 0.1 },
    150: { name: 'Forest Gate', tag: 'Gerbang Fajar', fog: 0x0d211d, fogD: 0.019, amb: 0xa6ccb5, ambI: 1.12, key: 0xfff2cc, keyI: 2.05, rim: 0x99f2c8, rimI: 1.1, mote: 0xfff3b8, fx: 'gate', tint: 0xffe799, tintOp: 0.14, drift: 0 },
    151: { name: 'Spider Den', tag: 'Sarang Laba-laba', fog: 0x08161a, fogD: 0.029, amb: 0x7aa3ab, ambI: 0.88, key: 0xd6f0ff, keyI: 1.45, rim: 0x78e8ff, rimI: 1.18, mote: 0xc2f2ff, fx: 'web', tint: 0x73d8f0, tintOp: 0.16, drift: 0 },
    152: { name: 'Goblin Trail', tag: 'Jejak Goblin', fog: 0x1c140c, fogD: 0.024, amb: 0xa68968, ambI: 0.95, key: 0xffe0ad, keyI: 1.78, rim: 0xff8f40, rimI: 1.05, mote: 0xffca7a, fx: 'road', tint: 0xd98236, tintOp: 0.15, drift: 0.55 },
    153: { name: 'Abandoned Camp', tag: 'Perkemahan Sunyi', fog: 0x17100b, fogD: 0.026, amb: 0x9e7a5c, ambI: 0.9, key: 0xffcf99, keyI: 1.6, rim: 0xff7733, rimI: 1.0, mote: 0xffa65c, fx: 'dust', tint: 0xc45c26, tintOp: 0.14, drift: 0.3 },
    166: { name: 'Cracked Pillar', tag: 'Pilar Jurang', fog: 0x05141c, fogD: 0.032, amb: 0x5c8fa3, ambI: 0.78, key: 0xbdeeff, keyI: 1.35, rim: 0x3bf0c8, rimI: 1.3, mote: 0x80ffe4, fx: 'cavern', tint: 0x26b8a0, tintOp: 0.18, drift: 0 },
    170: { name: 'Goblin Tunnels', tag: 'Lorong Gelap', fog: 0x060b12, fogD: 0.036, amb: 0x526b82, ambI: 0.65, key: 0x9cc0e6, keyI: 1.05, rim: 0x3ed49f, rimI: 1.05, mote: 0x6bffc9, fx: 'cavern', tint: 0x206e5c, tintOp: 0.18, drift: 0 },
    171: { name: 'Lightless Passage', tag: 'Lorong Tanpa Cahaya', fog: 0x04070d, fogD: 0.04, amb: 0x45586e, ambI: 0.58, key: 0x89a8cc, keyI: 0.95, rim: 0x42b8e8, rimI: 1.0, mote: 0x63d6ff, fx: 'necro', tint: 0x1a4d73, tintOp: 0.2, drift: 0 },
    172: { name: 'Branching Paths', tag: 'Simpang Gua', fog: 0x07131a, fogD: 0.032, amb: 0x5f8599, ambI: 0.75, key: 0xb5dcf0, keyI: 1.2, rim: 0x4ae0b8, rimI: 1.1, mote: 0x7affdc, fx: 'wisp', tint: 0x288c7a, tintOp: 0.16, drift: 0.15 },
    173: { name: 'Collapsed Mine', tag: 'Tambang Runtuh', fog: 0x140e0a, fogD: 0.033, amb: 0x8c7561, ambI: 0.76, key: 0xe6c8a8, keyI: 1.25, rim: 0xe88940, rimI: 1.0, mote: 0xffb878, fx: 'dust', tint: 0xa66233, tintOp: 0.17, drift: 0.5 },
    174: { name: 'Goblin Dungeon', tag: 'Penjara Bawah Tanah', fog: 0x090812, fogD: 0.034, amb: 0x6b6085, ambI: 0.72, key: 0xc4b5e6, keyI: 1.15, rim: 0x9952ff, rimI: 1.15, mote: 0xb880ff, fx: 'necro', tint: 0x5e2ea6, tintOp: 0.18, drift: 0 },
    175: { name: 'Crumbling Stairs', tag: 'Tangga Rapuh', fog: 0x0a131c, fogD: 0.03, amb: 0x70879e, ambI: 0.82, key: 0xd1e2f2, keyI: 1.32, rim: 0x66b8ff, rimI: 1.1, mote: 0xa3d4ff, fx: 'crag', tint: 0x3b78ad, tintOp: 0.15, drift: 0.2 }
  };
  const palettes = {
    Leadership: { top: '#885ca6', base: '#38214f', dark: '#160d22', accent: '#eccdff', glow: 0xc996ff },
    Tactics:    { top: '#b2443b', base: '#551d20', dark: '#210a0d', accent: '#ffb79c', glow: 0xff7052 },
    Spirit:     { top: '#356da8', base: '#143254', dark: '#081526', accent: '#b3deff', glow: 0x63c5ff },
    Lore:       { top: '#33835e', base: '#163f34', dark: '#081c17', accent: '#aef5c3', glow: 0x5ce09b },
    Neutral:    { top: '#8e8a79', base: '#3e4242', dark: '#171a1c', accent: '#fff0cc', glow: 0xe6d3a3 },
    red:        { top: '#9e382f', base: '#48181b', dark: '#1a0709', accent: '#ffad91', glow: 0xff5a36 },
    green:      { top: '#377355', base: '#19382e', dark: '#091814', accent: '#b7ecc7', glow: 0x6fd99c }
  };
  const seatColors = [0xf3c781, 0x89e0df, 0xd3b7ff, 0xb2df94];

  function reducedMotion() {
    return !prefs.motion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isBoard3D() {
    if (!ready || !prefs.table3d) return false;
    if (inHub || !S || (typeof ed !== 'undefined' && ed)) return false;
    if (duoPlaying) return seenBy !== null && !S.end;
    return !selecting;
  }

  function loadEmbeddedPortraits() {
    if (typeof document === 'undefined') return;
    const styles = [...(document.querySelectorAll?.('style') || [])].map(s => s.textContent || '').join('\n');
    const re = /\.artNo(\d+)\{--pic:url\("([^"]+)"\)\}/g;
    let m;
    while ((m = re.exec(styles))) {
      const id = +m[1], url = m[2];
      if (!portraitUrls.has(id)) portraitUrls.set(id, url);
    }
    const reArena = /\.arenaTex(\d+)\{--arena:url\("([^"]+)"\)\}/g;
    while ((m = reArena.exec(styles))) {
      const sc = +m[1], url = m[2];
      if (!arenaUrls.has(sc)) arenaUrls.set(sc, url);
    }
  }

  function ensurePortrait(id) {
    if (portraitImgs.has(id)) return portraitImgs.get(id);
    const url = portraitUrls.get(id);
    if (!url || typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      for (const [k, tex] of texCache) {
        if (k.startsWith(id + '|')) { tex.dispose(); texCache.delete(k); }
      }
      for (const a of actors.values()) if (a.cardId === id) a.sig = '';
      if (zoneActors.has('quest') && S?.q === id) zoneActors.get('quest').sig = '';
      if (ready) { sync(); ensureLoop(); }
    };
    img.src = url;
    portraitImgs.set(id, img);
    return img;
  }

  function baseArenaSc(sc) {
    if (arenaUrls.has(sc)) return sc;
    if (sc === 3 || sc === 5) return 0;
    if (sc === 6 || sc === 8 || sc === 10) return 1;
    if (sc === 4 || sc === 7 || sc === 9 || sc >= 11) return 2;
    return sc >= 0 && sc <= 2 ? sc : 0;
  }

  function ensureArena(sc) {
    if (arenaImgs.has(sc)) return arenaImgs.get(sc);
    const url = arenaUrls.get(sc);
    if (!url || typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      arenaTableTex.get(sc)?.dispose();
      arenaTableTex.delete(sc);
      if (ready && tableTopMat && (activeTheme === sc || baseArenaSc(activeTheme) === sc)) {
        arenaTableTex.get(activeTheme)?.dispose();
        arenaTableTex.delete(activeTheme);
        tableTopMat.map = getArenaTableTexture(activeTheme);
        tableTopMat.needsUpdate = true;
        ensureLoop();
      }
    };
    img.src = url;
    arenaImgs.set(sc, img);
    return img;
  }

  function getArenaTableTexture(sc) {
    if (arenaTableTex.has(sc)) return arenaTableTex.get(sc);
    const baseSc = baseArenaSc(sc);
    const img = ensureArena(baseSc);
    if (!img || !img.complete || !img.naturalWidth) return fallbackTableMap;

    const cv = document.createElement('canvas');
    cv.width = 1536; cv.height = 1024;
    const ctx = cv.getContext('2d');
    const scale = Math.max(1536 / img.naturalWidth, 1024 / img.naturalHeight);
    const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
    ctx.drawImage(img, (1536 - dw) / 2, (1024 - dh) / 2, dw, dh);
    const tints = {
      3: 'rgba(130, 52, 16, 0.26)',
      4: 'rgba(10, 74, 82, 0.32)',
      5: 'rgba(18, 66, 48, 0.24)',
      6: 'rgba(78, 92, 118, 0.28)',
      7: 'rgba(64, 28, 98, 0.32)',
      8: 'rgba(116, 78, 36, 0.26)',
      9: 'rgba(72, 24, 24, 0.30)',
      10: 'rgba(44, 88, 122, 0.30)',
      11: 'rgba(54, 40, 92, 0.32)',
      12: 'rgba(118, 22, 34, 0.32)',
      13: 'rgba(34, 12, 62, 0.38)'
    };
    if (!arenaUrls.has(sc) && tints[sc]) {
      ctx.fillStyle = tints[sc];
      ctx.fillRect(0, 0, 1536, 1024);
    }

    // Subtle dark readability vignette so 3D cards pop sharply over the painted terrain
    const vg = ctx.createRadialGradient(768, 512, 160, 768, 512, 860);
    vg.addColorStop(0, 'rgba(4, 10, 14, 0.14)');
    vg.addColorStop(0.72, 'rgba(4, 10, 14, 0.24)');
    vg.addColorStop(1, 'rgba(3, 7, 11, 0.56)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 1536, 1024);

    // Subtle inlaid Gondorian brass frame & battle-line divider
    ctx.strokeStyle = 'rgba(226, 189, 120, 0.34)';
    ctx.lineWidth = 4;
    roundRect(ctx, 26, 26, 1484, 972, 24);
    ctx.stroke();

    ctx.save();
    ctx.translate(768, 492);
    ctx.strokeStyle = 'rgba(235, 198, 126, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-620, 0); ctx.lineTo(620, 0); ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    arenaTableTex.set(sc, tex);
    return tex;
  }

  function makeWebTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.82)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 7; i++) {
      const a = (i / 7) * (Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); ctx.stroke();
    }
    ctx.lineWidth = 1.4;
    for (const r of [42, 82, 124, 168, 212]) {
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const a = (i / 7) * (Math.PI / 2);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const pa = ((i - 0.5) / 7) * (Math.PI / 2);
          ctx.quadraticCurveTo(Math.cos(pa) * r * 0.88, Math.sin(pa) * r * 0.88, x, y);
        }
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeStreamTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(60, 240, 225, 0)');
    g.addColorStop(0.35, 'rgba(68, 232, 222, 0.48)');
    g.addColorStop(0.5, 'rgba(175, 255, 248, 0.72)');
    g.addColorStop(0.65, 'rgba(68, 232, 222, 0.48)');
    g.addColorStop(1, 'rgba(60, 240, 225, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = 'rgba(220, 255, 252, 0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) {
      const y = 32 + (i % 5) * 16;
      const x = (i * 43) % 440;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 35, y - 8, x + 72, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSvgPath(ctx, name, cx, cy, size, fill, stroke, lineWidth = 1.7) {
    const d = paths[name] || paths.star;
    if (typeof Path2D === 'undefined') return;
    const vb = name === 'tree' ? 64 : 24;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    const sc = size / vb;
    ctx.scale(sc, sc);
    const p = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(p);
    }
    ctx.restore();
  }

  function makeBackTexture(isEncounter) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 720;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(256, 340, 30, 256, 360, 420);
    if (isEncounter) {
      g.addColorStop(0, '#5d1c19'); g.addColorStop(0.55, '#240d10'); g.addColorStop(1, '#0c0609');
    } else {
      g.addColorStop(0, '#274d73'); g.addColorStop(0.55, '#11253b'); g.addColorStop(1, '#07111c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 720);

    // Ornate double gold border
    ctx.strokeStyle = isEncounter ? '#d98a5f' : '#e6c683';
    ctx.lineWidth = 8;
    roundRect(ctx, 18, 18, 476, 684, 24);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isEncounter ? '#ffb08577' : '#ffe8b388';
    roundRect(ctx, 34, 34, 444, 652, 16);
    ctx.stroke();

    // Sunburst seal rings
    ctx.save();
    ctx.translate(256, 360);
    ctx.strokeStyle = isEncounter ? '#e08b58aa' : '#edd092aa';
    ctx.lineWidth = 2.5;
    for (const r of [108, 126, 152]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 12);
      ctx.beginPath();
      ctx.moveTo(0, -128);
      ctx.lineTo(i % 2 ? 6 : 9, -146);
      ctx.lineTo(0, i % 2 ? -168 : -192);
      ctx.lineTo(i % 2 ? -6 : -9, -146);
      ctx.closePath();
      ctx.fillStyle = isEncounter ? '#d6734766' : '#e8c88266';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (isEncounter) {
      drawSvgPath(ctx, 'eye', 256, 360, 140, null, '#ff9c6e', 2.1);
    } else {
      drawSvgPath(ctx, 'tree', 256, 355, 165, '#f5dca0', null, 0);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 2);
  }

  function cardSignature(c, hand, tags, selected, available) {
    const st = [
      c.i, hand ? 1 : 0, c.type === 'Hero' ? c.r : hand ? c.cost : c.engagement_cost,
      c.willpower != null ? wp(c) : '-', c.threat != null ? risk(c) : '-',
      c.hit_points ? `${atk(c)}/${def(c)}/${life(c)}` : '-',
      c.quest_points != null ? `${c.p}/${c.quest_points}` : '-',
      c.a?.length || 0, selected ? 1 : 0, available ? 1 : 0,
      tags.join(','), prefs.contrast ? 1 : 0
    ];
    return st.join('|');
  }

  function getCardTexture(c, hand, tags, selected, available) {
    const sig = cardSignature(c, hand, tags, selected, available);
    if (texCache.has(sig)) return texCache.get(sig);
    if (texCache.size > 220) {
      const oldest = texCache.keys().next().value;
      texCache.get(oldest)?.dispose();
      texCache.delete(oldest);
    }

    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 720;
    const ctx = cv.getContext('2d');
    const colKey = colour(c);
    const pal = palettes[colKey] || palettes.Neutral;

    // Base card body
    const bg = ctx.createLinearGradient(0, 0, 512, 720);
    bg.addColorStop(0, pal.top);
    bg.addColorStop(0.45, pal.base);
    bg.addColorStop(1, pal.dark);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 720);

    // Portrait / Artwork area (lazy-loaded on demand for fast web startup)
    const img = ensurePortrait(c.i);
    const hasArt = hasImage(c) && img && img.complete && img.naturalWidth > 0;
    ctx.save();
    roundRect(ctx, 20, 20, 472, 505, 18);
    ctx.clip();
    if (hasArt) {
      const scale = Math.max(472 / img.naturalWidth, 505 / img.naturalHeight) * 1.06;
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      const defaultFy = ['Location', 'Treachery', 'Objective', 'Quest', 'Campaign'].includes(c.type) ? 0.48 : (c.type === 'Enemy' || c.type === 'Event') ? 0.42 : 0.28;
      const fy = heroCropY[c.i] ?? defaultFy;
      const dx = 256 - dw / 2;
      const dy = 20 - Math.max(0, (dh - 505) * fy);
      ctx.drawImage(img, dx, dy, dw, dh);
      const vig = ctx.createLinearGradient(0, 260, 0, 525);
      vig.addColorStop(0, 'rgba(5,12,20,0)');
      vig.addColorStop(0.7, 'rgba(5,12,20,0.55)');
      vig.addColorStop(1, pal.dark);
      ctx.fillStyle = vig;
      ctx.fillRect(20, 20, 472, 505);
    } else {
      const rg = ctx.createRadialGradient(256, 250, 20, 256, 265, 260);
      rg.addColorStop(0, pal.top);
      rg.addColorStop(0.65, pal.base);
      rg.addColorStop(1, '#081018');
      ctx.fillStyle = rg;
      ctx.fillRect(20, 20, 472, 505);

      // Decorative runic circle
      ctx.strokeStyle = pal.accent + '44';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(256, 265, 128, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(256, 265, 106, 0, Math.PI * 2); ctx.stroke();

      const mid = c.type === 'Hero' ? heroMark(c.i) : trait(c, 'Spider') ? 'spider' : emblem(c.type);
      const filled = ['tree', 'heart', 'star'].includes(mid);
      drawSvgPath(ctx, mid, 256, 268, 170, filled ? pal.accent + 'bb' : null, filled ? null : pal.accent + 'cc', 1.85);
    }
    ctx.restore();

    // Inner metallic frame
    ctx.strokeStyle = available ? '#7fffe0' : selected ? '#ffe082' : '#ebd096aa';
    ctx.lineWidth = available || selected ? 7 : 4.5;
    roundRect(ctx, 14, 14, 484, 692, 22);
    ctx.stroke();

    ctx.strokeStyle = '#ffe8b544';
    ctx.lineWidth = 2;
    roundRect(ctx, 24, 24, 464, 672, 16);
    ctx.stroke();

    // Card Type header pill
    ctx.fillStyle = 'rgba(7, 15, 23, 0.78)';
    roundRect(ctx, 136, 28, 240, 38, 19);
    ctx.fill();
    ctx.strokeStyle = pal.accent + '88';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.font = '700 21px "Source Sans 3", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(label(c)).toUpperCase(), 256, 48);

    // Top-left Cost / Resource / Engagement Badge
    const badgeVal = c.type === 'Hero' ? c.r : hand ? c.cost : c.engagement_cost;
    if (badgeVal != null) {
      const isGold = c.type === 'Hero';
      ctx.save();
      ctx.beginPath();
      ctx.arc(68, 68, 44, 0, Math.PI * 2);
      const cg = ctx.createRadialGradient(58, 56, 6, 68, 68, 44);
      if (isGold) {
        cg.addColorStop(0, '#fff0b8'); cg.addColorStop(0.65, '#d99b3c'); cg.addColorStop(1, '#7a4b12');
      } else if (c.type === 'Enemy') {
        cg.addColorStop(0, '#a83a32'); cg.addColorStop(0.7, '#4d1518'); cg.addColorStop(1, '#1f080a');
      } else {
        cg.addColorStop(0, pal.top); cg.addColorStop(0.75, pal.base); cg.addColorStop(1, '#10151f');
      }
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isGold ? '#fff2be' : '#f2d59b';
      ctx.stroke();
      ctx.fillStyle = isGold ? '#2d1a04' : '#fff8e8';
      ctx.font = '700 44px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(badgeVal), 68, 71);
      ctx.restore();
    }

    // Top-right Attachment Count or Selected Check
    if (c.a?.length) {
      ctx.fillStyle = '#103433ee';
      roundRect(ctx, 404, 30, 82, 46, 14);
      ctx.fill();
      ctx.strokeStyle = '#eac983';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawSvgPath(ctx, 'gem', 427, 53, 24, null, '#ffd984', 2);
      ctx.fillStyle = '#fff3d6';
      ctx.font = '700 26px "Source Sans 3", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(c.a.length), 446, 55);
    }

    // Active status tags pill above title
    if (tags.length) {
      const tagStr = tags.slice(0, 2).join(' · ');
      ctx.font = '700 23px "Source Sans 3", sans-serif';
      const tw = Math.min(448, ctx.measureText(tagStr).width + 34);
      ctx.fillStyle = c.q ? 'rgba(11, 48, 56, 0.92)' : 'rgba(8, 21, 29, 0.92)';
      roundRect(ctx, 256 - tw / 2, 444, tw, 42, 11);
      ctx.fill();
      ctx.strokeStyle = c.q ? '#7fded4' : '#e8c987';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.q ? '#c2fbff' : '#ffe9b5';
      ctx.textAlign = 'center';
      ctx.fillText(tagStr, 256, 466);
    }

    // Card Name Banner
    const nb = ctx.createLinearGradient(20, 500, 492, 500);
    nb.addColorStop(0, 'rgba(9,15,24,0.92)');
    nb.addColorStop(0.5, prefs.contrast ? '#02070d' : pal.base);
    nb.addColorStop(1, 'rgba(9,15,24,0.92)');
    ctx.fillStyle = nb;
    ctx.fillRect(20, 498, 472, 102);
    ctx.strokeStyle = '#e5c68b88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 498); ctx.lineTo(492, 498);
    ctx.moveTo(20, 600); ctx.lineTo(492, 600);
    ctx.stroke();

    ctx.fillStyle = '#fff5df';
    ctx.font = '700 37px "Alegreya", Georgia, serif';
    ctx.textAlign = 'center';
    let lines = wrapLines(ctx, c.name, 444);
    if (lines.length === 1) {
      ctx.fillText(lines[0], 256, 551);
    } else {
      ctx.font = '700 32px "Alegreya", Georgia, serif';
      lines = wrapLines(ctx, c.name, 448);
      ctx.fillText(lines[0], 256, 533);
      ctx.fillText(lines[1], 256, 570);
    }

    // Bottom Stats Bar
    ctx.fillStyle = prefs.contrast ? '#01060c' : 'rgba(5, 13, 22, 0.95)';
    roundRect(ctx, 20, 602, 472, 92, 14);
    ctx.fill();

    const items = [];
    if (c.willpower != null) items.push(['star', wp(c), '#ffd87a', delta8(c, 'star', wp(c))]);
    if (c.threat != null) items.push(['eye', risk(c), '#ff8c7b', delta8(c, 'eye', risk(c))]);
    if (c.hit_points) {
      items.push(['sword', atk(c), '#ff9582', delta8(c, 'sword', atk(c))]);
      items.push(['shield', def(c), '#95cbf6', delta8(c, 'shield', def(c))]);
      items.push(['heart', life(c), '#fb7977', delta8(c, 'heart', life(c))]);
    }
    if (c.quest_points != null) items.push(['flag', `${c.p}/${c.quest_points}`, '#96ddb4', '']);

    if (items.length) {
      const stepW = 456 / items.length;
      items.forEach(([ic, val, col, chg], idx) => {
        const cx = 28 + stepW * (idx + 0.5);
        const cy = 648;
        if (chg) {
          ctx.fillStyle = chg === 'raised8' ? '#1c5238' : '#6b2426';
          roundRect(ctx, cx - stepW * 0.44, cy - 28, stepW * 0.88, 56, 10);
          ctx.fill();
        }
        const txt = String(val) + (chg === 'raised8' ? '↑' : chg === 'lowered8' ? '↓' : '');
        ctx.font = items.length >= 4 ? '700 32px "Source Sans 3", sans-serif' : '700 36px "Source Sans 3", sans-serif';
        const tw = ctx.measureText(txt).width;
        const iconSize = items.length >= 4 ? 26 : 30;
        const totalW = iconSize + 6 + tw;
        const startX = cx - totalW / 2;
        const filled = ['star', 'heart'].includes(ic);
        drawSvgPath(ctx, ic, startX + iconSize / 2, cy, iconSize, filled ? col : null, filled ? null : col, 2.1);
        ctx.fillStyle = chg === 'raised8' ? '#adffc4' : chg === 'lowered8' ? '#ffb6a6' : '#fff2d9';
        ctx.textAlign = 'left';
        ctx.fillText(txt, startX + iconSize + 6, cy + 2);
      });
    } else {
      ctx.fillStyle = pal.accent;
      ctx.font = '700 26px "Source Sans 3", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.sphere || c.traits?.[0] || label(c), 256, 648);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texCache.set(sig, tex);
    return tex;
  }

  function makeWoodTextures() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');
    const bumpCv = document.createElement('canvas');
    bumpCv.width = 1024; bumpCv.height = 1024;
    const bctx = bumpCv.getContext('2d');

    ctx.fillStyle = '#241811';
    ctx.fillRect(0, 0, 1024, 1024);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 1024, 1024);

    let seed = 9182;
    const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

    // Rich walnut planks & organic grain
    for (let y = 0; y < 1024; y += 2) {
      const plank = Math.floor(y / 128);
      const v = 22 + ((plank * 7) % 11) + Math.sin(y * 0.09 + rnd() * 0.5) * 6;
      ctx.fillStyle = `rgb(${v + 16}, ${v + 4}, ${Math.max(8, v - 6)})`;
      ctx.fillRect(0, y, 1024, 2);
      const bv = Math.floor(120 + Math.sin(y * 0.25) * 20 + rnd() * 14);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 1024, 2);
    }
    for (let p = 1; p < 8; p++) {
      ctx.fillStyle = '#0f0906';
      ctx.fillRect(0, p * 128 - 1, 1024, 3);
      bctx.fillStyle = '#303030';
      bctx.fillRect(0, p * 128 - 1, 1024, 3);
    }

    // Inlaid Dark-Emerald Leather Playmat & Gondorian Brass Filigree
    const mg = ctx.createRadialGradient(512, 512, 60, 512, 512, 460);
    mg.addColorStop(0, 'rgba(18, 46, 48, 0.76)');
    mg.addColorStop(0.7, 'rgba(11, 28, 33, 0.82)');
    mg.addColorStop(1, 'rgba(14, 20, 22, 0.35)');
    ctx.fillStyle = mg;
    roundRect(ctx, 54, 54, 916, 916, 36);
    ctx.fill();

    ctx.strokeStyle = 'rgba(219, 182, 110, 0.42)';
    ctx.lineWidth = 5;
    roundRect(ctx, 58, 58, 908, 908, 34);
    ctx.stroke();
    ctx.lineWidth = 2;
    roundRect(ctx, 74, 74, 876, 876, 26);
    ctx.stroke();

    // Subtle Middle-earth Compass Rose & Map Contours in center
    ctx.save();
    ctx.translate(512, 502);
    ctx.strokeStyle = 'rgba(226, 189, 120, 0.16)';
    ctx.lineWidth = 2;
    for (const r of [95, 190, 290, 380]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 8);
      ctx.beginPath(); ctx.moveTo(95, 0); ctx.lineTo(i % 2 ? 220 : 380, 0); ctx.stroke();
      ctx.restore();
    }
    // Battle-line brass divider
    ctx.strokeStyle = 'rgba(235, 196, 122, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-410, 0); ctx.lineTo(410, 0); ctx.stroke();
    ctx.restore();

    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const bump = new THREE.CanvasTexture(bumpCv);
    return { map, bump };
  }

  // Shared token geometries & materials
  let cardGeo, coinGeo, coinMat, woundGeo, woundMat, progGeo, progMat, haloGeo, haloTex, moteTex, beamTex, shadowFaceTex, diamondGeo, diamondMat;

  function makeHaloTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 352;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 352);
    for (let i = 0; i < 6; i++) {
      const pad = 12 + i * 3.5;
      ctx.strokeStyle = `rgba(255,255,255,${(0.34 - i * 0.05).toFixed(3)})`;
      ctx.lineWidth = 14 - i * 1.8;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 16;
      roundRect(ctx, pad, pad, 256 - pad * 2, 352 - pad * 2, 22);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeMoteTexture() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  function makeBeamTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    const vg = ctx.createLinearGradient(0, 0, 0, 256);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.22, 'rgba(255,255,255,0.22)');
    vg.addColorStop(0.74, 'rgba(255,255,255,0.78)');
    vg.addColorStop(0.94, 'rgba(255,255,255,0.92)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 8; i++) {
      const x = (i + 0.5) * 32;
      const rg = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      rg.addColorStop(0, 'rgba(255,255,255,0.18)');
      rg.addColorStop(0.5, 'rgba(255,255,255,1)');
      rg.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - 16, 0, 32, 256);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function makeShadowFaceTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 364;
    const ctx = cv.getContext('2d');
    const bg = ctx.createRadialGradient(128, 182, 16, 128, 182, 195);
    bg.addColorStop(0, '#3a104f');
    bg.addColorStop(0.55, '#190726');
    bg.addColorStop(1, '#09030f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 364);
    ctx.strokeStyle = 'rgba(220, 120, 255, 0.85)';
    ctx.lineWidth = 6;
    roundRect(ctx, 12, 12, 232, 340, 16);
    ctx.stroke();
    // Glowing Eye of Shadow sigil
    ctx.save();
    ctx.translate(128, 178);
    ctx.shadowColor = '#ff4dff';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = '#ff9be8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-78, 0);
    ctx.quadraticCurveTo(0, -64, 78, 0);
    ctx.quadraticCurveTo(0, 64, -78, 0);
    ctx.closePath();
    ctx.stroke();
    const iris = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
    iris.addColorStop(0, '#fff3b0');
    iris.addColorStop(0.42, '#ff6833');
    iris.addColorStop(0.78, '#b81d66');
    iris.addColorStop(1, 'rgba(90, 0, 120, 0)');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07020c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f2c8ff';
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EFEK BAYANGAN', 128, 316);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function initSharedAssets() {
    cardGeo = new THREE.BoxGeometry(1.54, 2.2, 0.038);
    edgeMat = new THREE.MeshStandardMaterial({ color: 0xd8be8a, roughness: 0.55, metalness: 0.25 });
    backPlayerTex = makeBackTexture(false);
    backEncTex = makeBackTexture(true);

    coinGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.046, 20);
    coinMat = new THREE.MeshStandardMaterial({ color: 0xffcf66, emissive: 0x3b2504, roughness: 0.24, metalness: 0.86 });

    woundGeo = new THREE.OctahedronGeometry(0.145, 0);
    woundMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x7a0d08, roughness: 0.2, metalness: 0.35 });

    progGeo = new THREE.OctahedronGeometry(0.135, 0);
    progMat = new THREE.MeshStandardMaterial({ color: 0x62f5a9, emissive: 0x165e3b, roughness: 0.22, metalness: 0.3 });

    haloGeo = new THREE.PlaneGeometry(1.86, 2.54);
    haloTex = makeHaloTexture();
    moteTex = makeMoteTexture();
    beamTex = makeBeamTexture();
    shadowFaceTex = makeShadowFaceTexture();
    diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
    diamondMat = new THREE.MeshStandardMaterial({ color: 0xffe07d, emissive: 0x996b12, roughness: 0.18, metalness: 0.8 });
  }

  function createCardActor(key, isEncounter = false) {
    const group = new THREE.Group();
    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.42, metalness: 0.08
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: isEncounter ? backEncTex : backPlayerTex, roughness: 0.46, metalness: 0.14
    });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    const mesh = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Lay card flat on XZ table by default whenmesh.rotation.x = -Math.PI/2
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);

    // Glowing selection/playable feathered aura frame
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex, color: 0x57f2c8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.015;
    group.add(halo);

    // Snare / Feint binding ring
    const snareMat = new THREE.MeshBasicMaterial({
      color: 0x88f7b2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    const snare = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.68, 24), snareMat);
    snare.rotation.x = -Math.PI / 2;
    snare.position.y = 0.04;
    group.add(snare);

    // Tutorial floating gold beacon
    const beacon = new THREE.Mesh(diamondGeo, diamondMat);
    beacon.visible = false;
    beacon.position.set(0, 0.55, -0.95);
    group.add(beacon);

    const tokenGroup = new THREE.Group();
    group.add(tokenGroup);

    boardGroup.add(group);
    const actor = {
      key, uid: null, cardId: -1, cardRef: null, isHand: false, isEncounter,
      group, mesh, frontMat, backMat, halo, haloMat, snare, snareMat, beacon, tokenGroup,
      sig: '', tokenSig: '',
      pos: new THREE.Vector3(0, 2, 0),
      targetPos: new THREE.Vector3(0, 0, 0),
      rot: new THREE.Euler(0, 0, 0),
      targetRot: new THREE.Euler(0, 0, 0),
      scale: 1, targetScale: 1,
      lungeOffset: new THREE.Vector3(),
      hoverLift: 0, lastSeen: 0,
      hitData: null
    };
    mesh.userData.actor = actor;
    actors.set(key, actor);
    return actor;
  }

  function updateCardTokens(actor, c, faceDown) {
    const coins = !faceDown && (c.type === 'Hero' || c.i === 81) ? Math.min(12, c.r || 0) : 0;
    const wounds = !faceDown ? Math.min(12, c.d || 0) : 0;
    const progs = !faceDown && (c.type === 'Location' || c.quest_points != null) ? Math.min(12, c.p || 0) : 0;
    const tSig = `${coins}|${wounds}|${progs}`;
    if (actor.tokenSig === tSig) return;
    actor.tokenSig = tSig;
    while (actor.tokenGroup.children.length) actor.tokenGroup.remove(actor.tokenGroup.children[0]);
    if (actor.isHand) return;

    for (let i = 0; i < coins; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      const stack = i % 5, col = Math.floor(i / 5);
      m.position.set(-0.55 + col * 0.28, 0.045 + stack * 0.048, -0.14);
      m.castShadow = true;
      actor.tokenGroup.add(m);
    }
    for (let i = 0; i < wounds; i++) {
      const m = new THREE.Mesh(woundGeo, woundMat);
      m.position.set(0.52 - (i % 3) * 0.24, 0.09, -0.36 + Math.floor(i / 3) * 0.26);
      m.scale.set(1, 0.65, 1);
      actor.tokenGroup.add(m);
    }
    for (let i = 0; i < progs; i++) {
      const m = new THREE.Mesh(progGeo, progMat);
      m.position.set(-0.48 + (i % 4) * 0.31, 0.085, 0.42 - Math.floor(i / 4) * 0.25);
      m.scale.set(1, 0.6, 1);
      actor.tokenGroup.add(m);
    }
  }

  function buildEnvironment() {
    tableGroup = new THREE.Group();
    boardGroup = new THREE.Group();
    fxGroup = new THREE.Group();
    envGroup = new THREE.Group();
    scene.add(envGroup, tableGroup, boardGroup, fxGroup);

    // Sculpted Tabletop with Dynamic Scenario Oil-Painted Playmat
    const { map, bump } = makeWoodTextures();
    fallbackTableMap = map;
    tableTopMat = new THREE.MeshStandardMaterial({
      map: fallbackTableMap, bumpMap: bump, bumpScale: 0.028, roughness: 0.68, metalness: 0.08
    });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 15.5), tableTopMat);
    tableTop.position.set(0, -0.26, 0.2);
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    // Build 3 Scenario-Specific 3D Landmarks (Mirkwood, Anduin, Dol Guldur)
    const webTex = makeWebTexture();
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x1e1812, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x0f2a1f, roughness: 0.88 });
    const mossStoneMat = new THREE.MeshStandardMaterial({ color: 0x29362e, roughness: 0.9 });

    // 0: Mirkwood 3D gnarled ancient oaks, mossy boulders & subtle corner cobwebs
    const mirkGrp = new THREE.Group();
    for (const [x, z, s] of [[-11.6, -7.2, 1.15], [11.6, -7.1, 1.1], [-12.0, 5.2, 0.95], [12.0, 5.4, 0.95]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.58 * s, 3.8 * s, 7), barkMat);
      trunk.position.set(x, 1.6 * s, z);
      trunk.rotation.z = x < 0 ? -0.18 : 0.18;
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * s, 0), leafMat);
      canopy.position.set(x * 0.94, 3.6 * s, z * 0.94);
      canopy.scale.set(1.2, 0.65, 1.2);
      mirkGrp.add(trunk, canopy);
    }
    for (const [x, z, r] of [[-10.4, -5.8, 0.52], [10.6, -5.6, 0.46], [-10.8, 3.6, 0.42], [10.9, 3.9, 0.4]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mossStoneMat);
      rock.position.set(x, r * 0.35, z);
      rock.scale.set(1.2, 0.65, 1.0);
      mirkGrp.add(rock);
    }
    const baseWebMat = new THREE.MeshBasicMaterial({ map: webTex, color: 0xc2ecff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, rz] of [[-10.3, -5.9, 0], [10.3, -5.9, -Math.PI / 2], [10.3, 6.2, Math.PI], [-10.3, 6.2, Math.PI / 2]]) {
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), baseWebMat);
      wb.rotation.set(-Math.PI / 2, 0, rz);
      wb.position.set(x, 0.03, z);
      mirkGrp.add(wb);
    }
    envGroup.add(mirkGrp);

    // 1: Anduin 3D shimmering river channel, swaying golden reeds & riverside boulders
    const anduinGrp = new THREE.Group();
    const riverOverlayTex = makeStreamTexture();
    const riverRipMat = new THREE.MeshBasicMaterial({ map: riverOverlayTex, color: 0x8be2ff, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
    const riverRip = new THREE.Mesh(new THREE.PlaneGeometry(23.2, 3.8), riverRipMat);
    riverRip.rotation.x = -Math.PI / 2;
    riverRip.position.set(0, 0.022, -4.4);
    anduinGrp.add(riverRip);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.85 });
    reedNodes = [];
    for (const [bx, bz] of [[-11.2, -5.4], [-10.8, -4.6], [11.2, -5.3], [10.7, -4.5], [-11.3, 4.8], [11.3, 4.9]]) {
      const cl = new THREE.Group();
      cl.position.set(bx, 0, bz);
      for (let j = 0; j < 5; j++) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 1.15 + (j % 3) * 0.28, 5), reedMat);
        stalk.position.set((j - 2) * 0.14, 0.55, ((j * 7) % 3 - 1) * 0.12);
        stalk.rotation.z = (j - 2) * 0.08;
        cl.add(stalk);
      }
      anduinGrp.add(cl);
      reedNodes.push({ grp: cl, phase: bx * 0.7 + bz });
    }
    anduinGrp.visible = false;
    envGroup.add(anduinGrp);

    // 2: Dol Guldur 3D obsidian dungeon pillars, 4 flaming iron corner braziers & northern gate mist
    const dgGrp = new THREE.Group();
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.72, metalness: 0.32 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.45, metalness: 0.78 });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
    brazierFlames = [];
    for (const [bx, bz] of [[-10.8, -6.1], [10.8, -6.1], [-10.8, 6.2], [10.8, 6.2]]) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.42, 8), darkIronMat);
      bowl.position.set(bx, 0.22, bz);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 7), flameOuterMat);
      outer.position.set(bx, 0.75, bz);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 6), flameCoreMat);
      inner.position.set(bx, 0.64, bz);
      dgGrp.add(bowl, outer, inner);
      brazierFlames.push({ outer, inner, baseY: 0.75, phase: bx + bz });
    }
    for (const px of [-9.4, -4.4, 4.4, 9.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.6, 0.75), obsidianMat);
      col.position.set(px, 1.5, -7.85);
      dgGrp.add(col);
    }
    const dgGateGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 4.4),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0x8b4cff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    dgGateGlow.rotation.x = -Math.PI / 2;
    dgGateGlow.position.set(0, 0.025, -6.2);
    dgGrp.add(dgGateGlow);
    dgGrp.visible = false;
    envGroup.add(dgGrp);

    // 3: The Oath (MEC102) — Charred Woodmen Timber & Glowing Campfire Embers
    const oathGrp = new THREE.Group();
    const charredMat = new THREE.MeshStandardMaterial({ color: 0x1b120d, roughness: 0.95 });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7722, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, z, s] of [[-11.4, -6.9, 1.1], [11.4, -6.8, 1.05], [-11.8, 5.2, 0.9], [11.8, 5.1, 0.95]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.5 * s, 3.6 * s, 7), charredMat);
      trunk.position.set(x, 1.55 * s, z);
      trunk.rotation.z = x < 0 ? -0.22 : 0.22;
      const ember = new THREE.Mesh(new THREE.ConeGeometry(0.24 * s, 0.72 * s, 6), emberMat);
      ember.position.set(x * 0.9, 0.48, z * 0.9);
      oathGrp.add(trunk, ember);
    }
    const oathWash = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 5.0),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0xff7a2b, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    oathWash.rotation.x = -Math.PI / 2;
    oathWash.position.set(0, 0.025, -5.8);
    oathGrp.add(oathWash);
    oathGrp.visible = false;
    envGroup.add(oathGrp);

    // 4: The Caves of Nibin-Dûm (MEC102) — Subterranean Stalagmites & Glowing Dwarven Crystal Clusters
    const nibinGrp = new THREE.Group();
    const caveRockMat = new THREE.MeshStandardMaterial({ color: 0x162229, roughness: 0.88, metalness: 0.18 });
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0x3ef2cf, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, z, h] of [[-11.0, -6.4, 3.2], [11.0, -6.4, 3.1], [-11.4, 5.4, 2.5], [11.4, 5.5, 2.6], [-5.2, -7.8, 2.9], [5.2, -7.8, 2.8]]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.62, h, 6), caveRockMat);
      spire.position.set(x, h * 0.45, z);
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), crystalMat);
      crys.position.set(x * 0.91, 0.65, z * 0.91);
      crys.scale.set(0.75, 1.55, 0.75);
      nibinGrp.add(spire, crys);
    }
    const nibinGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.0, 4.8),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0x2de6c5, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    nibinGlow.rotation.x = -Math.PI / 2;
    nibinGlow.position.set(0, 0.025, -5.9);
    nibinGrp.add(nibinGlow);
    nibinGrp.visible = false;
    envGroup.add(nibinGrp);

    scenarioProps = [mirkGrp, anduinGrp, dgGrp, oathGrp, nibinGrp];
    locFx.anduinRip = riverRip;

    // Build Dynamic Active Location FX Layer (reacts to all 12 Location cards in S.loc!)
    const locGrp = new THREE.Group();
    envGroup.add(locGrp);

    const tintMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const tintPlane = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 15.1), tintMat);
    tintPlane.rotation.x = -Math.PI / 2;
    tintPlane.position.set(0, 0.018, 0.2);
    locGrp.add(tintPlane);

    // Great Forest Web expanded glowing cobweb nets
    const webFx = new THREE.Group();
    const bigWebMat = new THREE.MeshBasicMaterial({ map: webTex, color: 0xc2f6ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, rz] of [[-9.2, -5.0, 0], [9.2, -5.0, -Math.PI / 2], [9.2, 5.2, Math.PI], [-9.2, 5.2, Math.PI / 2]]) {
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), bigWebMat);
      wb.rotation.set(-Math.PI / 2, 0, rz);
      wb.position.set(x, 0.036, z);
      webFx.add(wb);
    }
    webFx.visible = false;
    locGrp.add(webFx);

    // Enchanted Stream glowing turquoise river ribbon across the battle-line
    const streamFx = new THREE.Group();
    const streamTex = makeStreamTexture();
    const streamMat = new THREE.MeshBasicMaterial({ map: streamTex, color: 0x52fff0, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    const streamMesh = new THREE.Mesh(new THREE.PlaneGeometry(23.4, 2.35), streamMat);
    streamMesh.rotation.x = -Math.PI / 2;
    streamMesh.position.set(0, 0.032, 0.05);
    streamFx.add(streamMesh);
    streamFx.visible = false;
    locGrp.add(streamFx);

    // Old Forest Road golden lantern pools
    const roadFx = new THREE.Group();
    const roadGlowMat = new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffd97d, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [rx, rz] of [[-5.6, 0.1], [-1.8, -0.1], [2.1, 0.1], [5.8, -0.1]]) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), roadGlowMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(rx, 0.028, rz);
      roadFx.add(pool);
    }
    roadFx.visible = false;
    locGrp.add(roadFx);

    // Forest Gate twin dawn archway shafts
    const gateFx = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe8a6, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const gx of [-3.4, 3.4]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 6.2, 12, 1, true), beamMat);
      beam.position.set(gx, 3.0, -6.2);
      gateFx.add(beam);
    }
    gateFx.visible = false;
    locGrp.add(gateFx);

    // Necromancer's Pass dark purple pulsing arcane ring
    const necroFx = new THREE.Group();
    const necroRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 36),
      new THREE.MeshBasicMaterial({ color: 0xb64aff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    necroRing.rotation.x = -Math.PI / 2;
    necroRing.position.set(0, 0.03, -0.4);
    necroFx.add(necroRing);
    necroFx.visible = false;
    locGrp.add(necroFx);

    // Gladden Fields bobbing eerie marsh will-o'-the-wisps
    const wispFx = new THREE.Group();
    wispNodes = [];
    const wispMat = new THREE.SpriteMaterial({ map: moteTex, color: 0x8dffcf, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(wispMat);
      const bx = -8.5 + i * 3.4, bz = (i % 2 ? -2.8 : 2.9);
      sp.position.set(bx, 0.95, bz);
      sp.scale.set(1.15, 1.15, 1);
      wispFx.add(sp);
      wispNodes.push({ sp, bx, bz, phase: i * 1.15 });
    }
    wispFx.visible = false;
    locGrp.add(wispFx);

    // Tower Gate fierce crimson portcullis alarm glow
    const alarmFx = new THREE.Group();
    const alarmPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 4.2),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0xff451f, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    alarmPlane.rotation.x = -Math.PI / 2;
    alarmPlane.position.set(0, 0.032, -5.6);
    alarmFx.add(alarmPlane);
    alarmFx.visible = false;
    locGrp.add(alarmFx);

    Object.assign(locFx, { tintMat, webFx, streamFx, streamTex, roadFx, gateFx, necroFx, necroRing, wispFx, alarmFx });

    // Carved Walnut & Brass Rim
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.48, metalness: 0.22 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc5a059, roughness: 0.3, metalness: 0.78 });
    for (const [w, h, d, x, y, z, mat] of [
      [24.8, 0.72, 0.48, 0, -0.14, -7.6, rimMat],
      [24.8, 0.72, 0.48, 0, -0.14, 8.0, rimMat],
      [0.48, 0.72, 16.0, -12.2, -0.14, 0.2, rimMat],
      [0.48, 0.72, 16.0, 12.2, -0.14, 0.2, rimMat],
      [24.1, 0.06, 0.09, 0, 0.01, -7.32, brassMat],
      [24.1, 0.06, 0.09, 0, 0.01, 7.72, brassMat]
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      tableGroup.add(m);
    }

    // Distant Middle-earth Mountain Silhouette Ring & Pine Trees
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x0c2028, roughness: 0.95, metalness: 0.02 });
    for (let i = 0; i < 18; i++) {
      const ang = -Math.PI * 0.92 + (i / 17) * Math.PI * 0.84;
      const dist = 24 + (i % 3) * 3.5;
      const h = 6.5 + ((i * 17) % 7) * 1.35;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(4.2 + (i % 4), h, 5), ridgeMat);
      peak.position.set(Math.sin(ang) * dist, h * 0.36 - 1.5, -Math.cos(ang) * dist * 0.72 - 6);
      peak.rotation.y = i * 0.7;
      envGroup.add(peak);
    }
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x091c21, roughness: 0.9 });
    for (let i = 0; i < 34; i++) {
      const side = i < 17 ? -1 : 1;
      const x = side * (9 + (i % 9) * 1.9) + ((i * 3) % 5 - 2) * 0.8;
      const z = -9.5 - (i % 6) * 2.1;
      const h = 2.6 + (i % 5) * 0.75;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.68 + (i % 3) * 0.18, h, 6), pineMat);
      tree.position.set(x, h * 0.42 - 0.5, z);
      envGroup.add(tree);
    }

    // Anduin Shimmering River Plane (visible in Scenario 1)
    const waterGeo = new THREE.PlaneGeometry(60, 18, 48, 16);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a536b, emissive: 0x071e2b, roughness: 0.16, metalness: 0.72, transparent: true, opacity: 0.88
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, -0.55, -15.5);
    waterMesh.visible = false;
    envGroup.add(waterMesh);

    // Dol Guldur Iron Prisoner Cage Pad (visible when prisoner exists)
    prisonCage = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4047, roughness: 0.45, metalness: 0.82 });
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.055, 10, 28), ironMat);
    baseRing.rotation.x = Math.PI / 2;
    prisonCage.add(baseRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), ironMat);
      bar.position.set(Math.cos(a) * 1.2, 0.26, Math.sin(a) * 1.2);
      prisonCage.add(bar);
    }
    prisonCage.visible = false;
    boardGroup.add(prisonCage);

    // Floating Atmospheric Fireflies / Embers
    const count = 110;
    const posArr = new Float32Array(count * 3);
    moteData = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 26;
      const y = 0.2 + Math.random() * 6.5;
      const z = (Math.random() - 0.5) * 18 - 1;
      posArr[i * 3] = x; posArr[i * 3 + 1] = y; posArr[i * 3 + 2] = z;
      moteData.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.35 + Math.random() * 0.75 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const moteMat = new THREE.PointsMaterial({
      map: moteTex, color: 0xffe299, size: 0.24, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false
    });
    motes = new THREE.Points(moteGeo, moteMat);
    envGroup.add(motes);

    // Lights
    ambientLight = new THREE.AmbientLight(0x8faab5, 0.95);
    keyLight = new THREE.DirectionalLight(0xfff0d4, 1.85);
    keyLight.position.set(5.5, 13.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0008;

    rimLight = new THREE.DirectionalLight(0x5ec4e8, 0.85);
    rimLight.position.set(-8, 7, -9);

    torchA = new THREE.PointLight(0xff8c3b, 0, 18, 1.6);
    torchA.position.set(-8.8, 3.4, -4.5);
    torchB = new THREE.PointLight(0xff7728, 0, 18, 1.6);
    torchB.position.set(8.8, 3.4, -4.5);
    dawnLight = new THREE.PointLight(0xffe699, 0, 26, 1.2);
    dawnLight.position.set(0, 6, 0);
    locLight = new THREE.PointLight(0x70ffd0, 0, 22, 1.5);
    locLight.position.set(0, 4.2, -1.8);
    cineLight = new THREE.PointLight(0xffe9b3, 0, 20, 1.4);
    cineLight.position.set(0, 3.8, 0);

    scene.add(ambientLight, keyLight, rimLight, torchA, torchB, dawnLight, locLight, cineLight);

    buildBoardFixtures();
  }

  function makeBadgeTexture(title, big, sub, accent = '#f0d08c', dangerRatio = 0, bgImg = null) {
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.save();
    roundRect(ctx, 10, 10, 364, 236, 24);
    ctx.clip();
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const sc = Math.max(364 / bgImg.naturalWidth, 236 / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * sc, dh = bgImg.naturalHeight * sc;
      ctx.drawImage(bgImg, 192 - dw / 2, 128 - dh / 2, dw, dh);
      const ov = ctx.createLinearGradient(0, 10, 0, 246);
      ov.addColorStop(0, 'rgba(5, 13, 19, 0.72)');
      ov.addColorStop(0.5, 'rgba(4, 11, 16, 0.46)');
      ov.addColorStop(1, 'rgba(5, 13, 19, 0.80)');
      ctx.fillStyle = ov;
      ctx.fillRect(10, 10, 364, 236);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, dangerRatio > 0.7 ? '#4a1719' : '#152e34');
      g.addColorStop(1, '#08131a');
      ctx.fillStyle = g;
      ctx.fillRect(10, 10, 364, 236);
    }
    ctx.restore();
    roundRect(ctx, 10, 10, 364, 236, 24);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = accent;
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(title).toUpperCase(), 192, 54, 344);

    ctx.fillStyle = '#fff7e6';
    ctx.font = '700 68px "Cinzel", Georgia, serif';
    ctx.fillText(String(big), 192, 140);

    ctx.fillStyle = '#e2f0ee';
    ctx.font = '700 25px "Source Sans 3", sans-serif';
    ctx.fillText(String(sub), 192, 206);
    ctx.shadowBlur = 0;

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildBoardFixtures() {
    const brass = new THREE.MeshStandardMaterial({ color: 0xd4af68, roughness: 0.3, metalness: 0.8 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x1a2d33, roughness: 0.75, metalness: 0.15 });

    // 1. 3D Quest Shrine (Upper-Left)
    const questGrp = new THREE.Group();
    const qBase = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 2.15), stone);
    qBase.receiveShadow = true;
    const qFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.95), brass);
    qFrame.position.y = 0.08;
    const qFaceMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
    const qFace = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 1.78), qFaceMat);
    qFace.rotation.x = -Math.PI / 2;
    qFace.position.y = 0.13;
    const qRunes = new THREE.Group();
    qRunes.position.set(0, 0.17, 0.96);
    questGrp.add(qBase, qFrame, qFace, qRunes);
    qFace.userData.zoneAct = () => action(duoPlaying ? 'co-quest' : 'quest');
    qBase.userData.zoneAct = qFace.userData.zoneAct;
    boardGroup.add(questGrp);
    zoneActors.set('quest', { group: questGrp, face: qFace, faceMat: qFaceMat, runes: qRunes, sig: '' });

    // 2. 3D Mechanical Brass Threat Dial (Lower-Left)
    const dialGrp = new THREE.Group();
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.14, 36), brass);
    outerRing.receiveShadow = true;
    const innerCoreMat = new THREE.MeshStandardMaterial({ color: 0x591717, emissive: 0x380909, roughness: 0.35, metalness: 0.4 });
    const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.16, 32), innerCoreMat);
    const pointerGrp = new THREE.Group();
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0xff9d5c, emissive: 0x992e08, roughness: 0.2, metalness: 0.7 }));
    needle.rotation.x = Math.PI / 2;
    needle.position.set(0, 0.15, -0.95);
    pointerGrp.add(needle);
    const dialFaceMat = new THREE.MeshBasicMaterial({ transparent: true });
    const dialFace = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.95), dialFaceMat);
    dialFace.rotation.x = -Math.PI / 2;
    dialFace.position.y = 0.1;
    dialGrp.add(outerRing, innerCore, pointerGrp, dialFace);
    outerRing.userData.zoneAct = () => { if (!duoPlaying) action('threat'); };
    dialFace.userData.zoneAct = outerRing.userData.zoneAct;
    boardGroup.add(dialGrp);
    zoneActors.set('dial', { group: dialGrp, pointer: pointerGrp, coreMat: innerCoreMat, faceMat: dialFaceMat, sig: '', angle: 0, targetAngle: 0 });

    // 3. 3D Stacked Encounter Deck & Player Deck
    for (const [key, isEnc] of [['encDeck', true], ['playerDeck', false]]) {
      const grp = new THREE.Group();
      const stackMat = [edgeMat, edgeMat, new THREE.MeshStandardMaterial({ map: isEnc ? backEncTex : backPlayerTex, roughness: 0.45 }), edgeMat, edgeMat, edgeMat];
      // BoxGeometry faces: +x, -x, +y (top!), -y, +z, -z
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1, 2.16), stackMat);
      stack.castShadow = true;
      stack.receiveShadow = true;
      const capMat = new THREE.MeshBasicMaterial({ transparent: true });
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.82), capMat);
      cap.rotation.x = -Math.PI / 2;
      grp.add(stack, cap);
      const trig = () => action(duoPlaying ? (isEnc ? 'co-enc' : 'co-bin-' + (seenBy ?? 0)) : (isEnc ? 'enc' : 'deck'));
      stack.userData.zoneAct = trig;
      cap.userData.zoneAct = trig;
      boardGroup.add(grp);
      zoneActors.set(key, { group: grp, stack, cap, capMat, sig: '' });
    }

    // 4. First-Player 3D Banner Flag (for Coop)
    const flagGrp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.45, 10), brass);
    pole.position.y = 0.72;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.1, 14), brass);
    ped.position.y = 0.05;
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xf3c781, emissive: 0x3d2a0a, side: THREE.DoubleSide, roughness: 0.5 });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.42, 8, 2), clothMat);
    cloth.position.set(0.35, 1.18, 0);
    flagGrp.add(ped, pole, cloth);
    flagGrp.visible = false;
    boardGroup.add(flagGrp);
    zoneActors.set('flag', { group: flagGrp, cloth, clothMat, targetPos: new THREE.Vector3() });
  }

  function applyScenarioBase(sc) {
    if (sc === 1) {
      // Journey Along the Anduin — Golden-Azure River Dawn
      scene.background = new THREE.Color(0x091c29);
      scene.fog = new THREE.FogExp2(0x0d2636, 0.022);
      ambientLight.color.setHex(0xa8cde0); ambientLight.intensity = 1.12;
      keyLight.color.setHex(0xffebc4); keyLight.intensity = 1.98;
      rimLight.color.setHex(0x6ad2ff); rimLight.intensity = 1.05;
      torchA.intensity = 0; torchB.intensity = 0;
      waterMesh.visible = true;
      motes.material.color.setHex(0xd8f4ff);
      moteDriftX = 0.25;
    } else if (sc === 2) {
      // Escape from Dol Guldur — Flickering Torchlit Dungeon Fortress
      scene.background = new THREE.Color(0x070a10);
      scene.fog = new THREE.FogExp2(0x0a0d14, 0.027);
      ambientLight.color.setHex(0x77829c); ambientLight.intensity = 0.82;
      keyLight.color.setHex(0xd4e0ff); keyLight.intensity = 1.3;
      rimLight.color.setHex(0x8862ff); rimLight.intensity = 0.9;
      torchA.intensity = 3.4; torchB.intensity = 3.4;
      waterMesh.visible = false;
      motes.material.color.setHex(0xff8c42);
      moteDriftX = 0;
    } else if (sc === 3) {
      // The Oath (MEC102) — Smoky Amber Twilight over Charred Mirkwood
      scene.background = new THREE.Color(0x140d08);
      scene.fog = new THREE.FogExp2(0x1a1009, 0.025);
      ambientLight.color.setHex(0xb58d68); ambientLight.intensity = 0.96;
      keyLight.color.setHex(0xffd79e); keyLight.intensity = 1.78;
      rimLight.color.setHex(0xff7730); rimLight.intensity = 1.12;
      torchA.intensity = 2.6; torchB.intensity = 2.6;
      waterMesh.visible = false;
      motes.material.color.setHex(0xffa952);
      moteDriftX = 0.32;
    } else if (sc === 4) {
      // The Caves of Nibin-Dûm (MEC102) — Subterranean Emerald-Obsidian Dwarven Cavern
      scene.background = new THREE.Color(0x040d14);
      scene.fog = new THREE.FogExp2(0x06131c, 0.031);
      ambientLight.color.setHex(0x6394a8); ambientLight.intensity = 0.8;
      keyLight.color.setHex(0xbae8ff); keyLight.intensity = 1.38;
      rimLight.color.setHex(0x2ff2cb); rimLight.intensity = 1.2;
      torchA.intensity = 2.9; torchB.intensity = 2.9;
      waterMesh.visible = false;
      motes.material.color.setHex(0x6effe0);
      moteDriftX = 0.08;
    } else if (sc >= 5 && sc <= 13) {
      // Angmar Awakened Campaign (MEC108) — Northern Arnor / Angmar Atmospheres
      const angmarThemes = {
        5:  [0x061414, 0x091c1a, 0x024, 0x86b59f, 0.96, 0xf2e3be, 1.78, 0x52d6a0, 0.95, 0, 0xc4ffba, 0.15],
        6:  [0x0c131d, 0x131d2b, 0x026, 0x8ca2bd, 0.92, 0xe8e4d8, 1.68, 0x6ea8e6, 1.05, 0, 0xcce0ff, 0.45],
        7:  [0x0e0817, 0x170d26, 0x030, 0x7d6b99, 0.80, 0xd8c4ff, 1.38, 0xa852ff, 1.25, 2.2, 0xd19eff, 0.2],
        8:  [0x16110a, 0x20180e, 0x025, 0xa88f6c, 0.94, 0xffd9a3, 1.75, 0xe08e45, 1.0, 0, 0xffcc88, 0.75],
        9:  [0x14090a, 0x1d0e10, 0x031, 0x8c6868, 0.78, 0xffc7a6, 1.35, 0xff5a36, 1.15, 2.8, 0xff9466, 0.1],
        10: [0x091520, 0x102233, 0x028, 0x85a8c4, 0.90, 0xdff0ff, 1.62, 0x5ec2ff, 1.15, 0, 0xc4e8ff, 0.55],
        11: [0x0c0b18, 0x141326, 0x029, 0x7e80a8, 0.84, 0xd6d4ff, 1.45, 0x8d6eff, 1.18, 1.8, 0xbdb5ff, 0.25],
        12: [0x17060a, 0x240b11, 0x029, 0x995c66, 0.82, 0xffb3a1, 1.50, 0xff3b4d, 1.30, 3.2, 0xff7082, 0.65],
        13: [0x080412, 0x120824, 0x033, 0x6b5694, 0.74, 0xc9b0ff, 1.28, 0x9e3bff, 1.35, 3.0, 0xc780ff, 0.3]
      };
      const t = angmarThemes[sc] || angmarThemes[5];
      scene.background = new THREE.Color(t[0]);
      scene.fog = new THREE.FogExp2(t[1], t[2] / 1000);
      ambientLight.color.setHex(t[3]); ambientLight.intensity = t[4];
      keyLight.color.setHex(t[5]); keyLight.intensity = t[6];
      rimLight.color.setHex(t[7]); rimLight.intensity = t[8];
      torchA.intensity = t[9]; torchB.intensity = t[9];
      waterMesh.visible = false;
      motes.material.color.setHex(t[10]);
      moteDriftX = t[11];
    } else {
      // Passage Through Mirkwood — Moonlit Emerald Forest Clearing
      scene.background = new THREE.Color(0x051218);
      scene.fog = new THREE.FogExp2(0x071920, 0.024);
      ambientLight.color.setHex(0x8cb8ae); ambientLight.intensity = 1.0;
      keyLight.color.setHex(0xf7e8c3); keyLight.intensity = 1.85;
      rimLight.color.setHex(0x4be0b8); rimLight.intensity = 0.95;
      torchA.intensity = 0; torchB.intensity = 0;
      waterMesh.visible = false;
      motes.material.color.setHex(0xc8ffad);
      moteDriftX = 0;
    }
    const propSc = sc < scenarioProps.length ? sc : baseArenaSc(sc);
    scenarioProps.forEach((grp, idx) => { grp.visible = idx === propSc; });
    if (tableTopMat) {
      tableTopMat.map = getArenaTableTexture(sc);
      tableTopMat.needsUpdate = true;
    }
    if (typeof document !== 'undefined' && document.body?.classList) {
      const baseTexSc = baseArenaSc(sc);
      for (let i = 0; i < 3; i++) document.body.classList.toggle('arenaTex' + i, i === baseTexSc);
    }
  }

  function applyLocationEffect(loc, force = false) {
    if (!scene) return;
    const locId = isBoard3D() && loc ? loc.i : -1;
    const fx = locationFxMap[locId] || null;
    const changed = locId !== activeLocId;
    if (!force && !changed) {
      const badge = hudBar?.querySelector?.('.hud3dArena');
      if (badge) {
        const realm = realmNames[activeTheme] || realmNames[0];
        badge.innerHTML = fx ? `${realm}<small>· ${fx.name}</small>` : realm;
      }
      return;
    }
    activeLocId = locId;

    // Reset base scenario atmosphere before layering active location effect
    applyScenarioBase(activeTheme < 0 ? 0 : activeTheme);

    if (locFx.webFx) locFx.webFx.visible = fx?.fx === 'web';
    if (locFx.streamFx) locFx.streamFx.visible = fx?.fx === 'stream';
    if (locFx.roadFx) locFx.roadFx.visible = fx?.fx === 'road';
    if (locFx.gateFx) locFx.gateFx.visible = fx?.fx === 'gate';
    if (locFx.necroFx) locFx.necroFx.visible = fx?.fx === 'necro';
    if (locFx.wispFx) locFx.wispFx.visible = fx?.fx === 'wisp';
    if (locFx.alarmFx) locFx.alarmFx.visible = fx?.fx === 'alarm';

    if (fx) {
      scene.background = new THREE.Color(fx.fog);
      scene.fog = new THREE.FogExp2(fx.fog, fx.fogD);
      ambientLight.color.setHex(fx.amb); ambientLight.intensity = fx.ambI;
      keyLight.color.setHex(fx.key); keyLight.intensity = fx.keyI;
      rimLight.color.setHex(fx.rim); rimLight.intensity = fx.rimI;
      motes.material.color.setHex(fx.mote);
      moteDriftX = fx.drift || 0;
      if (locFx.tintMat) {
        locFx.tintMat.color.setHex(fx.tint);
        locFx.tintMat.opacity = fx.tintOp;
      }
      locLight.color.setHex(fx.tint);
      locLight.intensity = fx.fx === 'alarm' ? 3.2 : 1.85;
      if (changed && !reducedMotion()) {
        spawnShockwave(0, 0.14, -1.2, fx.tint, 6.5, 0.9, false);
      }
    } else {
      if (locFx.tintMat) locFx.tintMat.opacity = 0;
      locLight.intensity = 0;
    }

    const badge = hudBar?.querySelector?.('.hud3dArena');
    if (badge) {
      const realm = realmNames[activeTheme] || realmNames[0];
      badge.innerHTML = fx ? `${realm}<small>· ${fx.name}</small>` : realm;
    }
  }

  function setScenarioTheme(sc) {
    if (!scene) return;
    const prev = activeTheme;
    activeTheme = sc;
    if (prev !== sc) applyScenarioBase(sc);
    applyLocationEffect(S?.loc || null, prev !== sc);
  }

  function rowPositions(count, centerX, z, maxSpan, stepIdeal = 1.82) {
    if (count <= 0) return [];
    const step = count > 1 ? Math.min(stepIdeal, maxSpan / (count - 1)) : 0;
    const start = centerX - ((count - 1) * step) / 2;
    return Array.from({ length: count }, (_, i) => [start + i * step, z]);
  }

  function setHudFolded(next) {
    hudFolded = !!next;
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.toggle('hudFolded', hudFolded);
    }
    const fb = hudBar?.querySelector?.('[data-hud-fold]');
    if (fb) {
      fb.setAttribute('aria-pressed', String(hudFolded));
      fb.textContent = hudFolded ? '▲ Panel' : '▼ Lipat';
    }
    if (ready) { updateCameraTargets(); ensureLoop(); }
  }

  function ensureHudBar() {
    if (hudBar || typeof document === 'undefined' || !document.body?.append) return;
    hudBar = document.createElement('div');
    hudBar.className = 'hud3dBar';
    hudBar.setAttribute('aria-label', 'Kontrol kamera 3D');
    hudBar.innerHTML =
      `<span class="hud3dArena">${realmNames[0]}</span>` +
      ['Meja', 'Dekat', 'Atas'].map((t, i) => `<button type="button" data-cam3d="${i}" aria-pressed="${i === camPreset}">${t}</button>`).join('') +
      `<button type="button" data-act="toggle-3d" title="Beralih ke tampilan kartu 2D klasik">2D</button>` +
      `<button type="button" class="hud3dFoldBtn" data-hud-fold="1" aria-pressed="false" title="Lipat / buka panel aksi agar meja 3D lebih luas">▼ Lipat</button>` +
      `<span class="hud3dHint">Geser meja · Cubit/Gulir zoom · Tahan/Klik kanan info</span>`;
    hudBar.addEventListener('click', ev => {
      const fb = ev.target.closest('[data-hud-fold]');
      if (fb) {
        ev.stopPropagation();
        setHudFolded(!hudFolded);
        return;
      }
      const b = ev.target.closest('[data-cam3d]');
      if (!b) return;
      ev.stopPropagation();
      camPreset = +b.dataset.cam3d;
      userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
      hudBar.querySelectorAll('[data-cam3d]').forEach((el, idx) => el.setAttribute('aria-pressed', idx === camPreset));
      updateCameraTargets();
    });
    document.body.append(hudBar);
  }

  function updateCameraTargets() {
    if (!camera) return;
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
    const aspect = vw / Math.max(1, vh);
    const isPortraitMobile = vw <= 900 && aspect < 0.95;
    const wideScale = aspect < 1.35
      ? (isPortraitMobile ? Math.min(1.9, 1.24 / Math.max(0.65, aspect)) : 1.35 / Math.max(0.75, aspect))
      : 1;

    if (!isBoard3D()) {
      // Atmospheric Diorama Camera for Title, Setup, Coop Lobby, and Lock Screen
      if (inHub) {
        targetCamPos.set(2.4, 5.2, 9.6);
        targetCamLook.set(0.8, 0.3, -1.2);
      } else if (duoPlaying && seenBy === null) {
        targetCamPos.set(0, 11.5, 10.5);
        targetCamLook.set(0, 0, -0.5);
      } else {
        targetCamPos.set(0, 7.6, 10.8);
        targetCamLook.set(0, 0.2, -0.6);
      }
      return;
    }

    const presets = duoPlaying
      ? [[0, 13.4, 11.2, 0, 0, 0.7], [0, 10.4, 12.6, 0, -0.2, 1.1], [0, 17.2, 4.2, 0, 0, 0.4]]
      : [[0, 11.4, 9.8, 0, 0, 0.95], [0, 8.7, 11.0, 0, -0.1, 1.35], [0, 15.6, 3.4, 0, 0, 0.55]];
    const [px, py, pz, lx, ly, lz] = presets[camPreset] || presets[0];
    const seatBias = duoPlaying && seenBy != null && seenBy >= 0 && S?.players?.length > 1
      ? ((seenBy / (S.players.length - 1)) - 0.5) * 2.2
      : 0;
    const zScale = wideScale * userZoom;
    const sideShift = duoPlaying && !isPortraitMobile ? 1.35 : 0;
    const portraitLiftZ = isPortraitMobile && !hudFolded ? 1.45 : (isPortraitMobile ? 0.45 : 0);
    targetCamPos.set(px + seatBias * 0.65 + userPanX, py * zScale, pz * zScale + userPanZ + portraitLiftZ * 0.35);
    targetCamLook.set(sideShift + seatBias * 0.45 + userPanX, ly, lz + userPanZ + portraitLiftZ);
  }

  function placeCard(c, opts) {
    const key = opts.key || ('u' + c.u);
    const isEnc = c.category === 'encounter' || c.category === 'burden' || ['Enemy', 'Location', 'Treachery', 'Objective'].includes(c.type);
    let actor = actors.get(key);
    const isNew = !actor;
    if (!actor) actor = createCardActor(key, isEnc);

    actor.uid = c.u ?? null;
    actor.cardId = c.i;
    actor.cardRef = c;
    actor.isHand = !!opts.hand;
    actor.lastSeen = syncStamp;
    actor.hitData = opts.hitData || (c.u != null ? { type: 'card', u: c.u, card: c } : null);

    const selected = !!P?.sel?.includes(c);
    const lit = c.u != null && (optionFor(c) >= 0 || (c.a && c.a.some(k => optionFor(k) >= 0)));
    const tut = c.u != null && isTutorialTarget(c);
    const marked = P?.enemy === c || S?.attacking === c;
    const trapped = has(c, 32) || (duoPlaying ? c.b?.feint != null && c.b?.feint === c.ctrl : !!c.b?.feint) || (!!S?.spears && S?.fight?.includes(c));

    const tags = opts.faceDown ? [] : [
      c.eng || (duoPlaying && S?.fight?.includes(c)) ? 'Terlibat' : '',
      S?.loc === c ? 'Aktif' : '',
      S?.currentQuest === c ? 'Misi aktif' : '',
      c.battle ? 'Battle' : '',
      c.q ? 'Misi' : '',
      c.t ? 'Lelah' : '',
      c.temp ? 'Sementara' : '',
      c.guard ? 'Dijaga' : '',
      c.sh?.length ? 'Bayangan ×' + c.sh.length : '',
      c.i === 81 && c.r ? '+' + c.r * 2 : '',
      trapped ? 'Terjerat' : ''
    ].filter(Boolean);

    if (!opts.faceDown) {
      const tex = getCardTexture(c, !!opts.hand, tags, selected, lit || tut);
      if (actor.frontMat.map !== tex) {
        actor.frontMat.map = tex;
        actor.frontMat.needsUpdate = true;
      }
      actor.frontMat.color.setHex(c.t && !opts.hand ? 0xb5b8be : 0xffffff);
    }

    actor.targetPos.set(opts.x, opts.y, opts.z);
    actor.targetRot.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    actor.targetScale = opts.scale || 1;

    // Spawn origin from proper deck or hand for smooth physical card flight!
    if (isNew) {
      const prevZone = c.u != null ? prevZones.get(c.u) : null;
      if (opts.hand && zoneActors.has('playerDeck')) {
        actor.pos.copy(zoneActors.get('playerDeck').group.position).add(new THREE.Vector3(0, 0.7, 0));
        actor.rot.set(0, Math.PI, Math.PI); // starts face-down and flips!
      } else if (isEnc && zoneActors.has('encDeck')) {
        actor.pos.copy(zoneActors.get('encDeck').group.position).add(new THREE.Vector3(0, 0.8, 0));
        actor.rot.set(0, 0, Math.PI);
      } else if (prevZone === 'hand') {
        actor.pos.set(opts.x * 0.5, 1.8, 5.2);
        actor.rot.set(0.4, 0, 0);
      } else {
        actor.pos.set(opts.x, opts.y + 1.1, opts.z);
        actor.rot.copy(actor.targetRot);
      }
      actor.scale = actor.targetScale * 0.85;
    }

    // Aura & Tutorial Beacon
    if (tut) {
      actor.haloMat.color.setHex(0xffd559);
      actor.haloMat.opacity = 0.72;
      actor.beacon.visible = true;
    } else if (selected) {
      actor.haloMat.color.setHex(0xffdf7a);
      actor.haloMat.opacity = 0.62;
      actor.beacon.visible = false;
    } else if (marked) {
      actor.haloMat.color.setHex(0xff5b3d);
      actor.haloMat.opacity = 0.62;
      actor.beacon.visible = false;
    } else if (lit) {
      actor.haloMat.color.setHex(0x4ef5c5);
      actor.haloMat.opacity = 0.48;
      actor.beacon.visible = false;
    } else {
      actor.haloMat.opacity = 0;
      actor.beacon.visible = false;
    }

    actor.snareMat.opacity = trapped && !opts.hand ? 0.68 : 0;
    updateCardTokens(actor, c, !!opts.faceDown);

    // Signature 3D VFX & Camera Choreography on iconic arrivals & Forest Snare traps
    if (!opts.hand && !opts.faceDown && isBoard3D() && !reducedMotion()) {
      const freshOpen = !prevBoardActive && S?.round === 1 && (S?.phase ?? 0) <= 1;
      if (isNew) {
        if (c.i === 72 && prevBoardActive) {
          triggerGandalfVfx(actor.targetPos);
        } else if (BOSS_CONFIG[c.i] && (prevBoardActive || freshOpen)) {
          triggerBossArrivalVfx(actor, c);
        } else if (c.i === 45 && prevBoardActive) {
          triggerBeornVfx(actor.targetPos);
        } else if (RELIC_CONFIG[c.i] && prevBoardActive) {
          triggerRelicVfx(actor.targetPos, c);
        }
      }
      if (trapped && prevBoardActive && c.u != null && !prevTrappedUids.has(c.u)) {
        triggerForestSnareVfx(actor.targetPos);
      }
    }
    return actor;
  }

  function isTutorialTarget(c) {
    if (!duoPlaying && typeof tutorialActive === 'function' && tutorialActive()) {
      return P?.opts?.[moves[hist.length]]?.c === c;
    }
    if (duoPlaying && typeof nextLesson === 'function') {
      const a = nextLesson();
      return a && P?.opts?.[a.k]?.c === c;
    }
    return false;
  }

  let syncStamp = 1;

  function updateQuestAndDecks(cfgPos) {
    const qAct = zoneActors.get('quest');
    const dAct = zoneActors.get('dial');
    const pDeck = zoneActors.get('playerDeck');
    const eDeck = zoneActors.get('encDeck');
    const flag = zoneActors.get('flag');

    if (!cfgPos?.quest || !isBoard3D()) {
      qAct.group.visible = false;
      dAct.group.visible = false;
      pDeck.group.visible = false;
      eDeck.group.visible = false;
      flag.group.visible = false;
      prisonCage.visible = false;
      return;
    }

    // Quest Shrine
    qAct.group.visible = true;
    qAct.group.position.set(cfgPos.quest[0], 0.02, cfgPos.quest[1]);
    const g = goal() || 0;
    const qImg = ensurePortrait(S.q);
    const qHasArt = !!(qImg && qImg.complete && qImg.naturalWidth > 0);
    const qSig = `${S.q}|${S.progress}|${g}|${danger()}|${qHasArt ? 1 : 0}`;
    if (qAct.sig !== qSig) {
      qAct.sig = qSig;
      qAct.faceMat.map?.dispose();
      qAct.faceMat.map = makeBadgeTexture(
        C[S.q]?.name?.replace('A Chosen Path: ', '') || 'Misi',
        g ? `${Math.min(S.progress, g)}/${g}${S.progress > g ? '+' : ''}` : '⚔',
        `Ancaman area ${danger()}`,
        '#edd08e',
        0,
        qImg
      );
      qAct.faceMat.needsUpdate = true;
      while (qAct.runes.children.length) qAct.runes.remove(qAct.runes.children[0]);
      const gems = Math.min(10, g);
      for (let i = 0; i < gems; i++) {
        const lit = i < Math.round((S.progress / Math.max(1, g)) * gems);
        const m = new THREE.Mesh(progGeo, lit ? progMat : edgeMat);
        m.position.set(-1.05 + (gems > 1 ? (i * 2.1) / (gems - 1) : 1.05), 0.04, 0);
        m.scale.set(0.85, 0.55, 0.85);
        qAct.runes.add(m);
      }
    }

    // Threat Dial
    dAct.group.visible = true;
    dAct.group.position.set(cfgPos.dial[0], 0.02, cfgPos.dial[1]);
    const thr = duoPlaying ? (S.players[seenBy >= 0 ? seenBy : S.first]?.threat ?? 0) : S.threat;
    dAct.targetAngle = ((thr / 50) - 0.5) * Math.PI * 1.55;
    const dSig = `${thr}|${duoPlaying ? (seenBy >= 0 ? seenBy : S.first) : 's'}`;
    if (dAct.sig !== dSig) {
      dAct.sig = dSig;
      dAct.faceMat.map?.dispose();
      dAct.faceMat.map = makeBadgeTexture(
        duoPlaying ? `Ancaman P${(seenBy >= 0 ? seenBy : S.first) + 1}` : 'Ancaman',
        `${thr}`,
        '/ 50 batas kalah',
        thr >= 40 ? '#ff876e' : '#e8c47e',
        thr / 50
      );
      dAct.faceMat.needsUpdate = true;
      dAct.coreMat.emissive.setHex(thr >= 42 ? 0x8f140e : thr >= 34 ? 0x5c190e : 0x2b0b0b);
    }

    // Encounter Deck
    eDeck.group.visible = true;
    eDeck.group.position.set(cfgPos.enc[0], 0.01, cfgPos.enc[1]);
    const eh = Math.max(0.04, Math.min(0.85, S.enc.length * 0.018));
    eDeck.stack.scale.y = eh;
    eDeck.stack.position.y = eh / 2;
    eDeck.stack.visible = S.enc.length > 0;
    eDeck.cap.position.y = (S.enc.length ? eh : 0.02) + 0.02;
    const eSig = `${S.enc.length}|${S.ed.length}`;
    if (eDeck.sig !== eSig) {
      eDeck.sig = eSig;
      eDeck.capMat.map?.dispose();
      eDeck.capMat.map = makeBadgeTexture('Pertemuan', S.enc.length, `Buang ${S.ed.length}`, '#e39674', 0.8);
      eDeck.capMat.needsUpdate = true;
    }

    // Player Deck
    pDeck.group.visible = true;
    pDeck.group.position.set(cfgPos.deck[0], 0.01, cfgPos.deck[1]);
    const pSeat = duoPlaying ? S.players[seenBy >= 0 ? seenBy : S.first] : S;
    const pLen = pSeat?.deck?.length ?? 0;
    const pBin = (pSeat?.bin?.length ?? 0) + (pSeat?.dead?.length ?? 0);
    const ph = Math.max(0.04, Math.min(0.85, pLen * 0.016));
    pDeck.stack.scale.y = ph;
    pDeck.stack.position.y = ph / 2;
    pDeck.stack.visible = pLen > 0;
    pDeck.cap.position.y = (pLen ? ph : 0.02) + 0.02;
    const pSig = `${pLen}|${pBin}|${duoPlaying ? (seenBy >= 0 ? seenBy : S.first) : 's'}`;
    if (pDeck.sig !== pSig) {
      pDeck.sig = pSig;
      pDeck.capMat.map?.dispose();
      pDeck.capMat.map = makeBadgeTexture(duoPlaying ? `Dek P${(seenBy >= 0 ? seenBy : S.first) + 1}` : 'Dek Pemain', pLen, `Buang ${pBin}`, '#abd9ff');
      pDeck.capMat.needsUpdate = true;
    }

    flag.group.visible = !!duoPlaying;
  }

  function syncDioramaCards() {
    // Ambient 3D landscape on Title, Lock Screen, and 2D mode; 3D Hero Preview diorama during Setup/Lobby
    const sc = S ? (S.sc || 0) : (!inHub && selecting ? ((lobby ? lobby.sc : buildState?.sc || 0) % 3) : 0);
    setScenarioTheme(sc);
    updateQuestAndDecks(null);
    if (inHub || !selecting || !prefs.table3d) return;

    let previewIds = [0, 4, 6];
    if (lobby?.seats?.[lobby.focus]) {
      previewIds = lobby.seats[lobby.focus].ids.filter(i => i != null);
    } else if (buildState?.ids?.length) {
      previewIds = buildState.ids;
    }

    const xs = rowPositions(previewIds.length, 0, 0.4, 5.2, 2.15);
    previewIds.forEach((id, idx) => {
      const hero = rawHero(id);
      placeCard(hero, {
        key: 'preview-' + idx + '-' + id,
        x: xs[idx][0], y: 0.14 + idx * 0.02, z: xs[idx][1],
        rx: 0.08, ry: (idx - 1) * -0.14, rz: 0,
        scale: 1.12
      });
    });
  }

  function syncSoloBoard() {
    setScenarioTheme(S.sc || 0);
    updateQuestAndDecks({
      quest: [-7.0, -4.35],
      enc: [7.0, -4.35],
      dial: [-6.85, 1.85],
      deck: [6.85, 1.85]
    });

    // Active Location on raised spot next to Quest Shrine
    if (S.loc) {
      placeCard(S.loc, { x: -4.25, y: 0.09, z: -4.35, scale: 1.02 });
      S.loc.a?.forEach((a, k) => placeCard(a, { x: -4.0 + k * 0.16, y: 0.04 - k * 0.01, z: -4.6 - k * 0.16, scale: 0.95 }));
    }

    // Staging Area
    const stageCenter = S.loc ? 1.05 : 0;
    const stageSpan = S.loc ? 8.2 : 10.4;
    const stageCoords = rowPositions(S.stage.length, stageCenter, -4.35, stageSpan, 1.82);
    S.stage.forEach((c, i) => {
      placeCard(c, { x: stageCoords[i][0], y: 0.05, z: stageCoords[i][1] });
      c.a?.forEach((a, k) => placeCard(a, { x: stageCoords[i][0] + 0.18 * (k + 1), y: 0.025, z: stageCoords[i][1] - 0.22 * (k + 1), scale: 0.95 }));
    });

    // Engaged Enemies in Middle Combat Trench (with tucked face-down Shadow Cards!)
    const fightCoords = rowPositions(S.fight.length, 0, -1.35, 11.4, 1.95);
    S.fight.forEach((e, i) => {
      const [fx, fz] = fightCoords[i];
      placeCard(e, { x: fx, y: 0.06, z: fz });
      e.a?.forEach((a, k) => placeCard(a, { x: fx + 0.2 * (k + 1), y: 0.03, z: fz - 0.22 * (k + 1), scale: 0.95 }));
      e.sh?.forEach((sh, k) => {
        placeCard(sh, {
          key: 'sh-' + sh.u,
          faceDown: true,
          x: fx - 0.22 - k * 0.14, y: 0.02 + k * 0.01, z: fz + 0.24 + k * 0.1,
          rx: Math.PI, ry: 0.18 + k * 0.08, rz: 0, scale: 0.94,
          hitData: { type: 'card', u: e.u, card: e }
        });
      });
    });

    // Dol Guldur Prisoner Cage
    const prisoners = [S.prison, S.mendor].filter(Boolean);
    if (prisoners.length) {
      prisonCage.visible = true;
      prisonCage.position.set(-6.85, 0.03, -1.25);
      prisoners.forEach((pr, idx) => {
        placeCard(pr, {
          key: 'prison-' + pr.u,
          faceDown: true,
          x: -6.85 + idx * 0.26, y: 0.05 + idx * 0.04, z: -1.25,
          rx: Math.PI, ry: 0.12, scale: 0.86,
          hitData: null
        });
      });
    } else prisonCage.visible = false;

    // Fellowship Row (Heroes & Allies + tucked Attachments + 90° physical Exhaust!)
    const teamCoords = rowPositions(S.team.length, 0, 1.88, 10.2, 1.9);
    S.team.forEach((h, i) => {
      const [hx, hz] = teamCoords[i];
      const questAdvance = h.q ? -0.32 : 0;
      placeCard(h, {
        x: hx, y: h.t ? 0.045 : 0.065, z: hz + questAdvance,
        ry: h.t ? -Math.PI / 2 : 0
      });
      h.a?.forEach((a, k) => {
        placeCard(a, {
          x: hx + 0.22 * (k + 1), y: 0.025 + k * 0.006, z: hz + questAdvance - 0.26 * (k + 1),
          ry: a.t ? -Math.PI / 4 : 0, scale: 0.93
        });
      });
    });

    // 3D Curved Hand Fan in Foreground (framed cleanly above bottom-left bar and left of right command panel)
    const hn = S.hand.length;
    const fanCenter = -1.75;
    const maxArcSpan = 7.8;
    const step = hn > 1 ? Math.min(1.22, maxArcSpan / (hn - 1)) : 0;
    const startX = fanCenter - ((hn - 1) * step) / 2;
    S.hand.forEach((c, i) => {
      const norm = hn > 1 ? (i / (hn - 1)) * 2 - 1 : 0;
      const x = startX + i * step;
      const z = 5.05 + norm * norm * 0.42;
      const y = 1.48 - norm * norm * 0.14 + i * 0.008;
      placeCard(c, {
        hand: true,
        x, y, z,
        rx: 0.74, ry: -norm * 0.16, rz: -norm * 0.1,
        scale: 0.88
      });
    });
  }

  function syncCoopBoard() {
    setScenarioTheme(S.sc || 0);
    // Shift table layout slightly left so right-hand .coRight decision panel never covers cards
    const cx = -1.65;
    updateQuestAndDecks({
      quest: [cx - 7.5, -4.7],
      enc: [cx + 6.9, -4.7],
      dial: [cx - 7.5, 2.4],
      deck: [cx + 6.9, 2.4]
    });

    if (S.loc) placeCard(S.loc, { x: cx - 4.7, y: 0.09, z: -4.7, scale: 0.96 });

    const stageCoords = rowPositions(S.stage.length, cx + (S.loc ? 0.9 : 0), -4.7, S.loc ? 8.2 : 10.4, 1.65);
    S.stage.forEach((c, i) => placeCard(c, { x: stageCoords[i][0], y: 0.05, z: stageCoords[i][1], scale: 0.92 }));

    const nSeats = S.players.length;
    const seatSpan = 11.4 / nSeats;
    const flag = zoneActors.get('flag');

    S.players.forEach((pl, p) => {
      const sx = cx - 5.7 + seatSpan * (p + 0.5);
      if (S.first === p) {
        flag.targetPos.set(sx - seatSpan * 0.38, 0.02, 2.8);
        flag.clothMat.color.setHex(seatColors[p] || 0xf3c781);
      }
      const foes = coop.foes(p);
      const foeCoords = rowPositions(foes.length, sx, -1.55, seatSpan - 0.55, 1.45);
      foes.forEach((e, i) => {
        placeCard(e, { x: foeCoords[i][0], y: 0.06, z: foeCoords[i][1], scale: 0.86 });
        e.sh?.forEach((sh, k) => {
          placeCard(sh, {
            key: 'sh-' + sh.u, faceDown: true,
            x: foeCoords[i][0] - 0.16, y: 0.02 + k * 0.01, z: foeCoords[i][1] + 0.18,
            rx: Math.PI, ry: 0.16, scale: 0.82,
            hitData: { type: 'card', u: e.u, card: e }
          });
        });
      });

      const team = coop.mine(p);
      const teamCoords = rowPositions(team.length, sx, 1.55, seatSpan - 0.4, 1.38);
      team.forEach((h, i) => {
        const qAdv = h.q ? -0.28 : 0;
        placeCard(h, {
          x: teamCoords[i][0], y: h.t ? 0.045 : 0.065, z: teamCoords[i][1] + qAdv,
          ry: h.t ? -Math.PI / 2 : 0, scale: 0.86
        });
        h.a?.forEach((a, k) => {
          placeCard(a, {
            x: teamCoords[i][0] + 0.16 * (k + 1), y: 0.025, z: teamCoords[i][1] + qAdv - 0.2 * (k + 1),
            ry: a.t ? -Math.PI / 4 : 0, scale: 0.8
          });
        });
      });
    });

    const prisoners = [S.prison, S.mendor].filter(Boolean);
    if (prisoners.length) {
      prisonCage.visible = true;
      prisonCage.position.set(cx - 7.5, 0.03, -1.3);
      prisoners.forEach((pr, idx) => placeCard(pr, {
        key: 'prison-' + pr.u, faceDown: true,
        x: cx - 7.5 + idx * 0.24, y: 0.05 + idx * 0.03, z: -1.3, rx: Math.PI, scale: 0.82, hitData: null
      }));
    } else prisonCage.visible = false;

    // PRIVACY INVARIANT: Only render active unlocked player's hand (`seenBy >= 0`); Spectators (`seenBy === -1`) see ZERO hands!
    if (seenBy !== null && seenBy >= 0 && S.players[seenBy] && !S.end) {
      const hand = S.players[seenBy].hand;
      const hn = hand.length;
      const step = hn > 1 ? Math.min(1.28, 9.4 / (hn - 1)) : 0;
      const startX = cx - ((hn - 1) * step) / 2;
      hand.forEach((c, i) => {
        const norm = hn > 1 ? (i / (hn - 1)) * 2 - 1 : 0;
        placeCard(c, {
          hand: true,
          x: startX + i * step,
          y: 1.32 - norm * norm * 0.14 + i * 0.008,
          z: 5.95 + norm * norm * 0.5,
          rx: 0.74, ry: -norm * 0.16, rz: -norm * 0.1,
          scale: 0.94
        });
      });
    }
  }

  function recordCurrentZones() {
    prevZones.clear();
    prevTrappedUids.clear();
    prevHandCards.clear();
    if (!S) return;
    if (S.loc) prevZones.set(S.loc.u, 'loc');
    const markTrapped = c => { if (c.a?.some(a => a.i === 32)) prevTrappedUids.add(c.u); };
    S.stage?.forEach(c => { prevZones.set(c.u, 'stage'); markTrapped(c); });
    S.fight?.forEach(c => { prevZones.set(c.u, 'fight'); markTrapped(c); });
    S.team?.forEach(c => { prevZones.set(c.u, 'team'); c.a?.forEach(a => prevZones.set(a.u, 'gear')); });
    if (duoPlaying) {
      S.players?.forEach(pl => pl.fight?.forEach(markTrapped));
      if (seenBy !== null && seenBy >= 0) {
        S.players?.[seenBy]?.hand?.forEach(c => {
          prevZones.set(c.u, 'hand');
          prevHandCards.set(c.u, c);
        });
      }
    } else {
      S.hand?.forEach(c => {
        prevZones.set(c.u, 'hand');
        prevHandCards.set(c.u, c);
      });
    }
  }

  function syncHeaderToggle() {
    if (typeof document === 'undefined') return;
    const on = isBoard3D();
    document.body.classList.toggle('board3d', on);
    ensureHudBar();
    for (const bar of document.querySelectorAll?.('header .utils, .coHeader .miniTools') || []) {
      let b = bar.querySelector('[data-act="toggle-3d"]');
      if (!b) {
        const wrap = document.createElement('span');
        wrap.innerHTML = util('toggle-3d', 'cube8', 'Meja 3D / Klasik');
        b = wrap.firstElementChild;
        bar.prepend(b);
      }
      b.classList.toggle('on3d', !!prefs.table3d);
      b.setAttribute('aria-pressed', String(!!prefs.table3d));
    }
  }

  function sync() {
    if (!ready) return;
    syncStamp++;
    syncHeaderToggle();

    if (isBoard3D()) {
      // Detect iconic Event plays in Co-op when a card leaves active hand into discard bin
      if (duoPlaying && prevBoardActive && seenBy !== null && S?.players?.[seenBy] && !reducedMotion()) {
        const curBin = S.players[seenBy].bin || [];
        for (const [u, prevCard] of prevHandCards) {
          if (ICONIC_EVENTS[prevCard.i] && curBin.some(b => b.u === u)) {
            triggerEventVfx(prevCard);
          }
        }
      }
      if (duoPlaying) syncCoopBoard();
      else syncSoloBoard();
    } else {
      prevBoardActive = false;
      camCue = null;
      syncDioramaCards();
    }

    // Remove stale card actors (spawning dissolve embers if an enemy was defeated!)
    clickables = [];
    for (const [k, a] of actors) {
      if (a.lastSeen !== syncStamp) {
        if (a.isEncounter && !a.isHand && isBoard3D() && !reducedMotion()) {
          spawnBurst(a.pos.x, a.pos.y + 0.25, a.pos.z, 0xff7838, 34, 3.2);
        }
        boardGroup.remove(a.group);
        actors.delete(k);
      } else if (a.hitData) {
        clickables.push(a.mesh);
      }
    }
    for (const z of ['quest', 'dial', 'encDeck', 'playerDeck']) {
      const za = zoneActors.get(z);
      if (za?.group.visible) {
        za.group.traverse(obj => { if (obj.isMesh && obj.userData.zoneAct) clickables.push(obj); });
      }
    }

    recordCurrentZones();
    prevBoardActive = isBoard3D();
    updateCameraTargets();
    ensureLoop();
  }

  // --- Live 3D Visual FX & Combat Choreography ---

  function actorPosByCard(face) {
    if (!face) return new THREE.Vector3(0, 0.3, -1.5);
    if (face.u != null && actors.has('u' + face.u)) return actors.get('u' + face.u).targetPos.clone();
    for (const a of actors.values()) if (a.cardId === face.i) return a.targetPos.clone();
    return new THREE.Vector3(0, 0.3, face.type === 'Enemy' ? -2.2 : 1.8);
  }

  function spawnBurst(x, y, z, hex, count = 24, speed = 2.6, rise = 1.6) {
    if (reducedMotion()) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: moteTex, color: hex, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Sprite(mat);
      const sz = 0.2 + Math.random() * 0.22;
      m.scale.set(sz, sz, 1);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      fxGroup.add(m);
      particles.push({
        mesh: m,
        baseSize: sz,
        vx: Math.cos(ang) * spd,
        vy: (0.4 + Math.random() * 1.1) * rise,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        gravity: rise > 2 ? -0.5 : 4.2
      });
    }
  }

  function spawnShockwave(x, y, z, hex, maxRadius = 2.2, dur = 0.55, dome = false) {
    if (reducedMotion()) return;
    const geo = dome
      ? new THREE.SphereGeometry(0.95, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)
      : new THREE.RingGeometry(0.25, 0.46, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: dome ? 0.58 : 0.88,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (!dome) m.rotation.x = -Math.PI / 2;
    fxGroup.add(m);
    shockwaves.push({ mesh: m, life: 0, dur, maxRadius, dome });
  }

  function spawnFloatText(x, y, z, text, color = '#ff9a85') {
    if (reducedMotion()) return;
    const isBanner = String(text).length > 5;
    const w = isBanner ? 512 : 256, h = 128;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.font = isBanner ? '700 44px "Cinzel", Georgia, serif' : '800 68px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = isBanner ? 8 : 10;
    ctx.strokeStyle = 'rgba(4, 10, 16, 0.94)';
    ctx.strokeText(text, w / 2, 64, w - 28);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, 64, w - 28);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.renderOrder = 25;
    sp.position.set(x, y + 0.55, z);
    sp.scale.set(isBanner ? 3.25 : 1.75, isBanner ? 0.82 : 0.88, 1);
    fxGroup.add(sp);
    floatLabels.push({ sprite: sp, tex, life: 0, dur: isBanner ? 1.4 : 1.15 });
  }

  function disposeGroupTree(grp) {
    grp.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  function triggerCameraBeat(focusVec, opts = {}) {
    if (!ready || !isBoard3D() || reducedMotion() || isDragging) return;
    const fx = Math.max(-6.5, Math.min(6.5, focusVec.x || 0));
    const fz = Math.max(-5.2, Math.min(3.5, focusVec.z || 0));
    const isFarRow = fz <= -3.4;
    const offsetY = opts.offsetY ?? (isFarRow ? 5.2 : 5.4);
    const offsetZ = opts.offsetZ ?? (isFarRow ? 6.4 : 4.8);
    const look = new THREE.Vector3(fx, 0.28, isFarRow ? fz + 0.45 : fz);
    const pos = new THREE.Vector3(fx * 0.78, offsetY, Math.min(11.2, fz + offsetZ));
    camCue = {
      pos, look,
      t: 0,
      inDur: opts.inDur ?? 0.34,
      hold: opts.hold ?? 0.56,
      outDur: opts.outDur ?? 0.52
    };
    ensureLoop();
  }

  function flashCineLight(x, z, hex, peak = 7.5, dur = 1.2) {
    if (!cineLight || reducedMotion()) return;
    cineLight.color.setHex(hex);
    cineLight.position.set(x, 3.6, z);
    activeAnims = activeAnims.filter(a => a.kind !== 'cineLight');
    activeAnims.push({ kind: 'cineLight', t: 0, dur, peak });
  }

  function spawnBeam(x, z, hex, radius = 0.92, height = 9.2, dur = 1.3) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.04, z);
    const outerMat = new THREE.MeshBasicMaterial({
      map: beamTex, color: hex, transparent: true, opacity: 0.52,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const innerMat = new THREE.MeshBasicMaterial({
      map: beamTex, color: 0xffeec2, transparent: true, opacity: 0.42,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 1.05, height, 24, 1, true), outerMat);
    outer.position.y = height / 2;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.42, height, 18, 1, true), innerMat);
    inner.position.y = height / 2;
    const ringMat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.65,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.78, radius * 1.06, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    grp.add(outer, inner, ring);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'beam', grp, outerMat, innerMat, ring, ringMat, t: 0, dur });
  }

  function spawnVortex(x, y, z, hex, count = 34, radius = 1.15, rise = 3.6, dur = 1.2) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const items = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: moteTex, color: i % 4 === 0 ? 0xffeeb3 : hex, transparent: true, opacity: 0.88,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Sprite(mat);
      const sz = 0.22 + Math.random() * 0.24;
      m.scale.set(sz, sz, 1);
      grp.add(m);
      items.push({
        mesh: m,
        baseSize: sz,
        ang0: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        rad: radius * (0.45 + Math.random() * 0.72),
        rise: rise * (0.55 + Math.random() * 0.65),
        spin: 4.2 + Math.random() * 3.4,
        delay: Math.random() * 0.16
      });
    }
    fxGroup.add(grp);
    activeAnims.push({ kind: 'vortex', grp, items, t: 0, dur });
  }

  function spawnVineCoils(x, z, dur = 1.35) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.08, z);
    const coils = [];
    const colors = [0x3ce88a, 0x8effb8, 0xd8f57a];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i], transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.92 + i * 0.14, 0.045, 8, 32), mat);
      mesh.rotation.set(Math.PI / 2 + (i - 1) * 0.28, i * 0.6, 0);
      mesh.position.y = 0.06 + i * 0.18;
      grp.add(mesh);
      coils.push({ mesh, baseY: 0.06 + i * 0.18, idx: i });
    }
    fxGroup.add(grp);
    activeAnims.push({ kind: 'vines', grp, coils, t: 0, dur });
  }

  function spawnShieldWard(x, z, hex = 0xffd766, dur = 1.05) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.06, z);
    const domeMat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.46,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.55, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.045, 8, 36), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    grp.add(dome, rim);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'ward', grp, domeMat, rimMat, t: 0, dur });
  }

  function spawnShadowFlip(x, z, dur = 1.25) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.24, z);
    const darkEdge = new THREE.MeshBasicMaterial({ color: 0x3b1354, transparent: true, opacity: 0.95 });
    const shadowFace = new THREE.MeshBasicMaterial({ map: shadowFaceTex, transparent: true, opacity: 0.98 });
    const shadowBack = new THREE.MeshBasicMaterial({ map: backEncTex, color: 0xd9b3ff, transparent: true, opacity: 0.96 });
    const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.1, 0.045), [darkEdge, darkEdge, darkEdge, darkEdge, shadowFace, shadowBack]);
    cardMesh.rotation.x = Math.PI / 2; // starts face-down, flips to reveal painted Eye of Shadow!
    const auraMat = new THREE.MeshBasicMaterial({
      map: haloTex, color: 0xd04dff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.7), auraMat);
    aura.rotation.x = -Math.PI / 2;
    grp.add(cardMesh, aura);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'shadowFlip', grp, cardMesh, auraMat, mats: [darkEdge, shadowFace, shadowBack], t: 0, dur, nextTrail: 0 });
  }

  function spawnArrow(from, to, delay = 0, opts = {}) {
    if (reducedMotion()) return;
    const color = opts.color ?? 0x7effc6;
    const grp = new THREE.Group();
    const shaftMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), shaftMat);
    shaft.rotation.x = Math.PI / 2;
    const tipMat = new THREE.MeshBasicMaterial({ color });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.25, 6), tipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.54;
    const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), glowMat);
    glow.position.z = 0.45;
    grp.add(shaft, tip, glow);
    grp.visible = false;
    fxGroup.add(grp);
    activeAnims.push({
      kind: 'arrow', grp, from: from.clone(), to: to.clone(),
      t: -delay, dur: opts.dur ?? 0.42, arc: opts.arc ?? 2.1,
      trailColor: color, nextTrail: 0
    });
  }

  function spawnArrowVolley(from, to, count = 3, color = 0x7effc6) {
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.32;
      const dst = to.clone();
      dst.x += spread;
      spawnArrow(from, dst, i * 0.065, { color, arc: 1.9 + i * 0.35, dur: 0.4 });
    }
  }

  function triggerGandalfVfx(pos) {
    cineCount++;
    spawnBeam(pos.x, pos.z, 0xcceeff, 1.05, 10.2, 1.45);
    spawnVortex(pos.x, 0.15, pos.z, 0xd8f0ff, 44, 1.35, 4.2, 1.35);
    spawnShockwave(pos.x, 0.12, pos.z, 0xffe49e, 3.2, 0.85, false);
    spawnShockwave(pos.x, 0.16, pos.z, 0xb8e6ff, 2.2, 0.65, false);
    flashCineLight(pos.x, pos.z, 0xdff5ff, 9.0, 1.4);
    spawnFloatText(pos.x, 0.85, pos.z, '✦ Gandalf', '#eef8ff');
    triggerCameraBeat(pos, { offsetY: 5.1, offsetZ: 4.6, hold: 0.58 });
    ensureLoop();
  }

  function triggerBossArrivalVfx(actor, c) {
    const cfg = BOSS_CONFIG[c.i] || { color: 0xff4b24, label: '⚔ ' + (c.name || 'Boss'), accent: '#ff9c75', shake: 0.24 };
    const pos = actor ? actor.targetPos : new THREE.Vector3(0, 0.1, -4.2);
    cineCount++;
    if (actor) {
      actor.pos.set(pos.x, 3.5, pos.z - 0.8);
      actor.rot.set(0.28, 0, 0);
    }
    spawnShockwave(pos.x, 0.1, pos.z, cfg.color, 3.5, 0.85, false);
    spawnShockwave(pos.x, 0.14, pos.z, 0xffe0b3, 2.1, 0.58, false);
    spawnVortex(pos.x, 0.12, pos.z, cfg.color, 38, 1.4, 3.5, 1.25);
    spawnBurst(pos.x, 0.35, pos.z, cfg.color, 36, 3.4, 2.2);
    flashCineLight(pos.x, pos.z, cfg.color, 8.8, 1.35);
    shakeTime = 0.42;
    shakeAmp = cfg.shake;
    spawnFloatText(pos.x, 0.8, pos.z, cfg.label, cfg.accent);
    triggerCameraBeat(pos, { offsetY: 4.9, offsetZ: 4.7, hold: 0.62 });
    ensureLoop();
  }

  function triggerForestSnareVfx(pos) {
    cineCount++;
    spawnVineCoils(pos.x, pos.z, 1.35);
    spawnVortex(pos.x, 0.15, pos.z, 0x62f5a9, 28, 1.05, 2.6, 1.15);
    spawnShockwave(pos.x, 0.1, pos.z, 0x52ff9b, 2.4, 0.72, false);
    flashCineLight(pos.x, pos.z, 0x52ff9b, 7.2, 1.15);
    spawnFloatText(pos.x, 0.7, pos.z, '🌿 Forest Snare', '#a8ffcb');
    ensureLoop();
  }

  function triggerBeornVfx(pos) {
    cineCount++;
    spawnShockwave(pos.x, 0.12, pos.z, 0xff7b2e, 3.0, 0.75, false);
    spawnBurst(pos.x, 0.3, pos.z, 0xff9b42, 34, 3.2, 2.1);
    flashCineLight(pos.x, pos.z, 0xff7b2e, 7.5, 1.1);
    shakeTime = 0.32;
    shakeAmp = 0.2;
    spawnFloatText(pos.x, 0.75, pos.z, '⚔ Beorn', '#ffd29e');
    ensureLoop();
  }

  function triggerRelicVfx(pos, c) {
    const cfg = RELIC_CONFIG[c.i];
    if (!cfg) return;
    cineCount++;
    spawnVortex(pos.x, 0.12, pos.z, cfg.color, 26, 0.95, 2.8, 1.1);
    spawnShockwave(pos.x, 0.1, pos.z, cfg.color, 2.1, 0.65, false);
    flashCineLight(pos.x, pos.z, cfg.color, 6.2, 1.0);
    spawnFloatText(pos.x, 0.65, pos.z, cfg.label, cfg.accent);
    ensureLoop();
  }

  function triggerEventVfx(c) {
    if (!c || reducedMotion()) return;
    cineCount++;
    const kind = ICONIC_EVENTS[c.i];
    if (kind === 'feint') {
      const p = S?.fight?.[0] ? actorPosByCard(publicFace(S.fight[0])) : new THREE.Vector3(0, 0.1, -1.35);
      spawnShieldWard(p.x, p.z, 0xffd766, 1.15);
      spawnShockwave(p.x, 0.12, p.z, 0xffdf7a, 2.8, 0.72, false);
      spawnBurst(p.x, 0.35, p.z, 0xffe699, 28, 2.6, 1.9);
      flashCineLight(p.x, p.z, 0xffd766, 7.5, 1.1);
      spawnFloatText(p.x, 0.75, p.z, '🛡 Feint!', '#fff0b3');
    } else if (kind === 'testofwill') {
      const p = new THREE.Vector3(0, 0.15, -3.2);
      spawnShieldWard(p.x, p.z, 0x6ce0ff, 1.15);
      spawnShockwave(p.x, 0.14, p.z, 0x80e8ff, 3.4, 0.78, false);
      spawnBurst(p.x, 0.45, p.z, 0xc76bff, 34, 3.6, 2.4);
      flashCineLight(p.x, p.z, 0x70e4ff, 8.2, 1.15);
      spawnFloatText(p.x, 0.75, p.z, '✦ Dibatalkan!', '#b8f0ff');
    } else if (kind === 'sneak') {
      const p = new THREE.Vector3(0, 0.12, 1.85);
      spawnVortex(p.x, 0.1, p.z, 0x9ef0ff, 34, 1.25, 3.2, 1.15);
      spawnShockwave(p.x, 0.12, p.z, 0xc996ff, 2.6, 0.68, false);
      flashCineLight(p.x, p.z, 0x9ef0ff, 7.2, 1.05);
      spawnFloatText(p.x, 0.75, p.z, '✦ Sneak Attack', '#d4f7ff');
    } else if (kind === 'search') {
      const enc = zoneActors.get('encDeck')?.group?.position || new THREE.Vector3(7, 0.1, -4.35);
      spawnBeam(enc.x, enc.z, 0x62d9ff, 0.78, 7.5, 1.15);
      spawnVortex(enc.x, 0.2, enc.z, 0x9eeeff, 26, 0.95, 2.6, 1.1);
      spawnFloatText(enc.x, 0.8, enc.z, "👁 Gandalf's Search", '#c7f4ff');
    } else if (kind === 'hospitality') {
      const p = new THREE.Vector3(0, 0.15, 1.85);
      spawnShockwave(p.x, 0.12, p.z, 0x68f7b0, 4.6, 0.9, false);
      spawnVortex(p.x, 0.15, p.z, 0x98ffbe, 36, 2.2, 3.0, 1.2);
      flashCineLight(p.x, p.z, 0x68f7b0, 7.2, 1.15);
      spawnFloatText(p.x, 0.75, p.z, "🌿 Beorn's Hospitality", '#b8ffd6');
    } else {
      const pal = palettes[c.sphere] || palettes.Neutral;
      spawnShockwave(0, 0.14, 0.5, pal.glow, 2.8, 0.68, false);
      spawnBurst(0, 0.35, 0.5, pal.glow, 26, 2.6, 2.2);
      spawnFloatText(0, 0.55, 0.5, c.name, pal.accent);
    }
    ensureLoop();
  }

  function triggerShadowFlipVfx(pos) {
    cineCount++;
    spawnShadowFlip(pos.x, pos.z, 1.25);
    spawnShockwave(pos.x, 0.1, pos.z, 0xb83dff, 2.4, 0.72, false);
    spawnBurst(pos.x, 0.35, pos.z, 0x9c2bff, 22, 2.4, 2.0);
    flashCineLight(pos.x, pos.z, 0xb83dff, 7.6, 1.15);
    spawnFloatText(pos.x, 0.9, pos.z, '👁 Bayangan!', '#e5b3ff');
    triggerCameraBeat(pos, { offsetY: 5.6, offsetZ: 5.0, hold: 0.42, inDur: 0.3, outDur: 0.45 });
    ensureLoop();
  }

  function triggerQuestAdvanceVfx() {
    cineCount++;
    const qPos = zoneActors.get('quest')?.group?.position || new THREE.Vector3(-7.0, 0.1, -4.35);
    spawnBeam(qPos.x, qPos.z, 0xffe082, 1.15, 10.0, 1.45);
    spawnShockwave(qPos.x, 0.14, qPos.z, 0x7effc6, 3.6, 0.85, false);
    spawnVortex(qPos.x, 0.2, qPos.z, 0xffe49e, 38, 1.4, 3.8, 1.3);
    flashCineLight(qPos.x, qPos.z, 0xffe082, 8.5, 1.35);
    triggerCameraBeat(qPos, { offsetY: 5.5, offsetZ: 5.0, hold: 0.52 });
    ensureLoop();
  }

  function triggerVictoryVfx() {
    cineCount++;
    const spots = [[0, 0.2, -1.2, 0xffe07d], [-4.2, 0.3, -2.5, 0x7effc6], [4.2, 0.3, -2.2, 0x9be8ff]];
    spots.forEach(([x, y, z, col], idx) => {
      setTimeout(() => {
        if (!ready) return;
        spawnBurst(x, y, z, col, 48, 4.4, 3.5);
        spawnShockwave(x, 0.14, z, col, 4.2, 0.9, false);
        ensureLoop();
      }, idx * 240);
    });
    activeAnims.push({ kind: 'dawn', t: 0, dur: 1.5 });
    ensureLoop();
  }

  function previewCinematic(kind = 'gandalf') {
    if (!ready) return false;
    const center = new THREE.Vector3(0, 0.15, -1.2);
    if (kind === 'gandalf') triggerGandalfVfx(new THREE.Vector3(0, 0.1, 1.8));
    else if (kind === 'boss') triggerBossArrivalVfx(null, C[93] || { i: 93, name: 'Hill Troll' });
    else if (kind === 'nazgul') triggerBossArrivalVfx(null, C[109] || { i: 109, name: 'Nazgûl of Dol Guldur' });
    else if (kind === 'snare') triggerForestSnareVfx(center);
    else if (kind === 'legolas') {
      cineCount++;
      spawnArrowVolley(new THREE.Vector3(1.8, 0.3, 1.85), new THREE.Vector3(-0.4, 0.25, -1.4), 3, 0x7effc6);
      flashCineLight(-0.4, -1.4, 0x7effc6, 7.0, 0.85);
      spawnFloatText(-0.4, 0.75, -1.4, '🏹 Legolas!', '#a8ffd6');
      ensureLoop();
    }
    else if (kind === 'feint') triggerEventVfx(C[48] || { i: 48, name: 'Feint', sphere: 'Tactics' });
    else if (kind === 'testofwill') triggerEventVfx(C[64] || { i: 64, name: 'A Test of Will', sphere: 'Spirit' });
    else if (kind === 'shadow') triggerShadowFlipVfx(center);
    else if (kind === 'quest') triggerQuestAdvanceVfx();
    else if (kind === 'win') triggerVictoryVfx();
    else return false;
    return true;
  }

  function spawnLunge(uid, targetVec, delay = 0) {
    if (reducedMotion() || uid == null) return;
    const actor = actors.get('u' + uid);
    if (!actor) return;
    const delta = targetVec.clone().sub(actor.targetPos).multiplyScalar(0.68);
    activeAnims.push({ kind: 'lunge', actor, delta, t: -delay, dur: 0.48 });
  }

  function playSoloFx(fxList) {
    if (!ready || reducedMotion() || !Array.isArray(fxList)) return;
    for (const f of fxList) {
      if (f.kind === 'play' && f.c?.type === 'Event') {
        triggerEventVfx(f.c);
      }
    }
    ensureLoop();
  }

  function enqueueEvents(events = []) {
    if (!ready || reducedMotion()) return;
    for (const e of events) {
      if (e.kind === 'strike' || e.kind === 'defend') {
        const dst = actorPosByCard(e.card);
        const srcs = e.sources || [];
        srcs.forEach((src, idx) => {
          const from = actorPosByCard(src);
          if (e.kind === 'strike' && src.i === 4) {
            cineCount++;
            spawnArrowVolley(from, dst, 3, 0x7effc6);
          } else if (e.bow && e.kind === 'strike' && C[src.i] && ranged(C[src.i])) {
            spawnArrow(from, dst, idx * 0.08, { color: 0xffe484 });
          } else {
            spawnLunge(src.u, dst, idx * 0.07);
          }
        });
        if (e.guards?.length) {
          for (const g of e.guards) {
            const gp = actorPosByCard(g);
            spawnShockwave(gp.x, 0.08, gp.z, 0x6ee7ff, 1.35, 0.72, true);
          }
        }
        setTimeout(() => {
          if (!ready) return;
          const hitColor = e.kind === 'strike' ? 0xffcb57 : (e.amount ? 0xff4933 : 0x70e4ff);
          spawnShockwave(dst.x, 0.12, dst.z, hitColor, 2.3, 0.55, false);
          spawnBurst(dst.x, 0.35, dst.z, hitColor, e.amount ? 32 : 16, 3.1, 1.5);
          if (e.amount > 0) {
            shakeTime = 0.28;
            shakeAmp = Math.min(0.28, 0.09 + e.amount * 0.035);
            spawnFloatText(dst.x, 0.4, dst.z, `−${e.amount}`, '#ff8a75');
          } else {
            spawnFloatText(dst.x, 0.4, dst.z, '0', '#9ee8ff');
          }
          ensureLoop();
        }, 210);
      } else if (e.kind === 'guard') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.06, p.z, 0x6ee7ff, 1.25, 0.65, true);
      } else if (e.kind === 'heal') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.08, p.z, 0x68f7b0, 1.8, 0.7, false);
        spawnBurst(p.x, 0.2, p.z, 0x8cffc7, 24, 1.2, 2.6);
        if (e.amount) spawnFloatText(p.x, 0.4, p.z, `+${e.amount}`, '#98ffbe');
      } else if (e.kind === 'hurt' && !events.some(x => x.sources)) {
        const p = actorPosByCard(e.card);
        spawnBurst(p.x, 0.3, p.z, 0xff4733, 22, 2.5, 1.4);
        if (e.amount) spawnFloatText(p.x, 0.4, p.z, `−${e.amount}`, '#ff8a75');
      } else if (e.kind === 'engage') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.08, p.z, 0xff5533, 2.2, 0.62, false);
      } else if (e.kind === 'shadow') {
        const p = actorPosByCard(e.card);
        triggerShadowFlipVfx(p);
      } else if (e.kind === 'quest') {
        triggerQuestAdvanceVfx();
      } else if (e.kind === 'travel' || e.kind === 'explore') {
        const p = S?.loc ? actorPosByCard(publicFace(S.loc)) : new THREE.Vector3(-5.3, 0.1, -4.4);
        spawnShockwave(p.x, 0.1, p.z, 0x9cf7c4, 2.6, 0.75, false);
        spawnBurst(p.x, 0.2, p.z, 0xffe28a, 24, 1.8, 2.4);
      } else if (e.kind === 'refresh') {
        activeAnims.push({ kind: 'dawn', t: 0, dur: 1.1 });
      } else if (e.kind === 'win') {
        triggerVictoryVfx();
      } else if (e.kind === 'loss') {
        spawnBurst(0, 0.5, 0, 0xff4028, 60, 3.8, 2.2);
      }
    }
    ensureLoop();
  }

  // --- Pointer Raycasting, Tooltips & Camera Controls ---

  function pickAtPointer(clientX, clientY) {
    if (!isBoard3D() || modal.open) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    return hits.length ? hits[0].object : null;
  }

  function show3DTip(c, cx, cy) {
    if (!c || modal.open) { hideTip(); return; }
    const html = duoPlaying ? desc2(c) : details(c) + (S.hand?.includes(c) && P?.mode === 'window' && reason(c) ? '<div class="warn">' + reason(c) + '</div>' : '');
    tip.innerHTML = html;
    tip.hidden = false;
    const w = tip.offsetWidth || 290, h = tip.offsetHeight || 220;
    tip.style.left = Math.max(8, cx + 22 + w < window.innerWidth ? cx + 18 : cx - w - 18) + 'px';
    tip.style.top = Math.max(8, Math.min(cy - 20, window.innerHeight - h - 12)) + 'px';
  }

  function clearLongPress() {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = 0; }
  }

  function bindEvents(canvas) {
    window.addEventListener('resize', () => {
      if (!ready) return;
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateCameraTargets();
      ensureLoop();
    });

    window.addEventListener('pointermove', ev => {
      pointerClient = [ev.clientX, ev.clientY];
      mouseNDC = [(ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1, (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1];
      if (!ready) return;

      if (activePointers.has(ev.pointerId)) {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }

      // Two-finger pinch-to-zoom & simultaneous pan on touch devices
      if (activePointers.size >= 2 && isBoard3D()) {
        clearLongPress();
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (pinchStartDist > 10 && dist > 10) {
          const ratio = pinchStartDist / dist;
          userZoom = Math.max(0.62, Math.min(1.48, pinchStartZoom * ratio));
          userPanX = Math.max(-5.8, Math.min(5.8, pinchPanStart[0] - (midX - pinchMid[0]) * 0.016));
          userPanZ = Math.max(-4.2, Math.min(4.6, pinchPanStart[1] - (midY - pinchMid[1]) * 0.016));
          dragMoved = true;
          camCue = null;
          updateCameraTargets();
          ensureLoop();
        }
        return;
      }

      // 1-finger or mouse tabletop pan (including touch drag starting on a card once moved > 10px)
      if (isDragging && isBoard3D()) {
        const dx = ev.clientX - dragStart[0], dy = ev.clientY - dragStart[1];
        const threshold = ev.pointerType === 'touch' ? 10 : 5;
        if (Math.hypot(dx, dy) > threshold) {
          dragMoved = true;
          clearLongPress();
        }
        if (dragMoved || ev.pointerType !== 'touch') {
          const panSpeed = ev.pointerType === 'touch' ? 0.017 : 0.014;
          userPanX = Math.max(-5.8, Math.min(5.8, panStart[0] - dx * panSpeed));
          userPanZ = Math.max(-4.2, Math.min(4.6, panStart[1] - dy * panSpeed));
          camCue = null;
          updateCameraTargets();
          ensureLoop();
        }
        return;
      }

      if (!isBoard3D() || ev.pointerType === 'touch') return;
      const obj = ev.target === canvas ? pickAtPointer(ev.clientX, ev.clientY) : null;
      if (obj !== hoveredHit) {
        hoveredHit = obj;
        canvas.classList.toggle('hovering3d', !!obj);
        const actor = obj?.userData?.actor;
        if (actor?.hitData?.card && cache.has(actor.hitData.u)) {
          show3DTip(cache.get(actor.hitData.u), ev.clientX, ev.clientY);
        } else {
          hideTip();
        }
        ensureLoop();
      } else if (hoveredHit?.userData?.actor?.hitData?.u && !tip.hidden) {
        show3DTip(cache.get(hoveredHit.userData.actor.hitData.u), ev.clientX, ev.clientY);
      }
    });

    canvas.addEventListener('pointerdown', ev => {
      if (!isBoard3D() || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      // Start 2-finger pinch-to-zoom immediately when second finger touches down
      if (activePointers.size >= 2) {
        clearLongPress();
        const pts = [...activePointers.values()];
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchStartZoom = userZoom;
        pinchMid = [(pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5];
        pinchPanStart = [userPanX, userPanZ];
        isDragging = false;
        dragMoved = true;
        camCue = null;
        return;
      }

      const obj = pickAtPointer(ev.clientX, ev.clientY);
      const isTouch = ev.pointerType === 'touch';
      dragMoved = false;
      dragStart = [ev.clientX, ev.clientY];
      panStart = [userPanX, userPanZ];

      if (!obj || isTouch) {
        isDragging = true;
        if (!obj) {
          camCue = null;
          canvas.classList.add('dragging3d');
        }
      }

      // Touch long-press (420ms) on any 3D card -> full card inspection modal + gentle haptic
      clearLongPress();
      if (isTouch && obj?.userData?.actor?.hitData?.type === 'card') {
        const cardUid = obj.userData.actor.hitData.u;
        longPressTimer = setTimeout(() => {
          longPressTimer = 0;
          if (dragMoved || !isBoard3D() || modal.open) return;
          const cardObj = cache.get(cardUid);
          if (!cardObj) return;
          suppressNextClick = true;
          isDragging = false;
          try { navigator.vibrate?.(18); } catch {}
          hideTip();
          (duoPlaying ? coRead : detailPage)(cardObj);
        }, 420);
      }
    });

    const endPointer = ev => {
      clearLongPress();
      const wasMulti = activePointers.size >= 2;
      activePointers.delete(ev.pointerId);
      if (wasMulti && activePointers.size < 2) {
        pinchStartDist = 0;
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 160);
      }
      if (isDragging && activePointers.size === 0) {
        isDragging = false;
        canvas.classList.remove('dragging3d');
      }
      // Double-tap empty table on touch -> reset camera zoom & pan
      if (ev.type === 'pointerup' && ev.pointerType === 'touch' && !dragMoved && !suppressNextClick && !modal.open && isBoard3D()) {
        const obj = pickAtPointer(ev.clientX, ev.clientY);
        if (!obj) {
          const now = performance.now();
          if (now - lastTapTime < 320 && Math.hypot(ev.clientX - lastTapPos[0], ev.clientY - lastTapPos[1]) < 42) {
            userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
            updateCameraTargets();
            ensureLoop();
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapPos = [ev.clientX, ev.clientY];
          }
        }
      }
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('click', ev => {
      if (suppressNextClick) { suppressNextClick = false; dragMoved = false; return; }
      if (!isBoard3D() || dragMoved || modal.open) { dragMoved = false; return; }
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      if (!obj) return;
      hideTip();
      if (obj.userData.zoneAct) { obj.userData.zoneAct(); return; }
      const hit = obj.userData.actor?.hitData;
      if (hit?.type === 'card' && hit.u != null) {
        action((duoPlaying ? 'co-card-' : 'c') + hit.u);
      }
    });

    canvas.addEventListener('dblclick', ev => {
      if (!isBoard3D()) return;
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      if (!obj) {
        userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
        updateCameraTargets();
        ensureLoop();
      }
    });

    canvas.addEventListener('contextmenu', ev => {
      if (!isBoard3D()) return;
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      const hit = obj?.userData?.actor?.hitData;
      if (hit?.type === 'card' && cache.has(hit.u)) {
        ev.preventDefault();
        hideTip();
        (duoPlaying ? coRead : detailPage)(cache.get(hit.u));
      }
    });

    canvas.addEventListener('wheel', ev => {
      if (!isBoard3D()) return;
      ev.preventDefault();
      camCue = null;
      userZoom = Math.max(0.62, Math.min(1.48, userZoom + Math.sign(ev.deltaY) * 0.065));
      updateCameraTargets();
      ensureLoop();
    }, { passive: false });

    document.addEventListener('focusin', ev => {
      const el = ev.target?.closest?.('.card[data-u]');
      focusedUid = el ? +el.dataset.u : null;
      if (ready) ensureLoop();
    });
  }

  // --- Main Render & Physics Tick ---

  function ensureLoop() {
    if (!rafId && ready && !document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    rafId = 0;
    if (!ready || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const tSec = now * 0.001;
    const fast = reducedMotion();
    const k = fast ? 1 : 1 - Math.exp(-11 * dt);
    let busy = false;

    // Camera smooth glide + cinematic cue choreography + mouse parallax + combat micro-shake
    const px = !fast ? mouseNDC[0] * (isBoard3D() ? 0.18 : 0.45) : 0;
    const py = !fast ? -mouseNDC[1] * (isBoard3D() ? 0.12 : 0.25) : 0;
    let goalPos = targetCamPos.clone().add(new THREE.Vector3(px, py, 0));
    let goalLook = targetCamLook.clone();
    if (camCue && !fast) {
      camCue.t += dt;
      const total = camCue.inDur + camCue.hold + camCue.outDur;
      if (camCue.t >= total) {
        camCue = null;
      } else {
        let w = 1;
        if (camCue.t < camCue.inDur) {
          const u = camCue.t / camCue.inDur;
          w = u * u * (3 - 2 * u);
        } else if (camCue.t > camCue.inDur + camCue.hold) {
          const u = (camCue.t - camCue.inDur - camCue.hold) / camCue.outDur;
          w = 1 - u * u * (3 - 2 * u);
        }
        goalPos.lerp(camCue.pos, w);
        goalLook.lerp(camCue.look, w);
        busy = true;
      }
    }
    if (camPos.distanceToSquared(goalPos) > 0.0002 || camLook.distanceToSquared(goalLook) > 0.0002) {
      camPos.lerp(goalPos, k);
      camLook.lerp(goalLook, k);
      busy = true;
    }
    const finalCam = camPos.clone();
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      finalCam.x += (Math.random() - 0.5) * shakeAmp;
      finalCam.y += (Math.random() - 0.5) * shakeAmp;
      finalCam.z += (Math.random() - 0.5) * shakeAmp;
      busy = true;
    }
    camera.position.copy(finalCam);
    camera.lookAt(camLook);

    // Card spring transforms, hover levitation & tilt
    for (const a of actors.values()) {
      const isHov = (hoveredHit && hoveredHit.userData.actor === a) || (focusedUid != null && a.uid === focusedUid);
      const goalLift = isHov ? (a.isHand ? 0.72 : 0.36) : 0;
      if (Math.abs(a.hoverLift - goalLift) > 0.002) { a.hoverLift += (goalLift - a.hoverLift) * (fast ? 1 : 1 - Math.exp(-15 * dt)); busy = true; }

      const gx = a.targetPos.x + a.lungeOffset.x;
      const gy = a.targetPos.y + a.hoverLift + a.lungeOffset.y;
      const gz = a.targetPos.z + (isHov && a.isHand ? -0.58 : 0) + a.lungeOffset.z;
      if (Math.hypot(a.pos.x - gx, a.pos.y - gy, a.pos.z - gz) > 0.002) {
        a.pos.x += (gx - a.pos.x) * k;
        a.pos.y += (gy - a.pos.y) * k;
        a.pos.z += (gz - a.pos.z) * k;
        busy = true;
      }

      const grx = isHov && a.isHand ? 0.86 : a.targetRot.x + (isHov ? -mouseNDC[1] * 0.14 : 0);
      const gry = isHov && a.isHand ? 0 : a.targetRot.y;
      const grz = isHov && a.isHand ? 0 : a.targetRot.z + (isHov ? -mouseNDC[0] * 0.14 : 0);
      if (Math.hypot(a.rot.x - grx, a.rot.y - gry, a.rot.z - grz) > 0.002) {
        a.rot.x += (grx - a.rot.x) * k;
        a.rot.y += (gry - a.rot.y) * k;
        a.rot.z += (grz - a.rot.z) * k;
        busy = true;
      }

      const gs = a.targetScale * (isHov ? (a.isHand ? 1.18 : 1.09) : 1);
      if (Math.abs(a.scale - gs) > 0.002) { a.scale += (gs - a.scale) * k; busy = true; }

      a.group.position.copy(a.pos);
      a.group.rotation.copy(a.rot);
      a.group.scale.setScalar(a.scale);

      if (a.beacon.visible && !fast) {
        a.beacon.position.y = 0.55 + Math.sin(tSec * 4.2) * 0.12;
        a.beacon.rotation.y = tSec * 2.4;
        busy = true;
      }
      if (a.haloMat.opacity > 0 && !fast) {
        a.halo.scale.setScalar(1 + Math.sin(tSec * 3.5 + (a.uid || 0)) * 0.025);
        busy = true;
      }
    }

    // Threat dial gear & Coop first-player flag
    const dAct = zoneActors.get('dial');
    if (dAct?.group.visible && Math.abs(dAct.angle - dAct.targetAngle) > 0.002) {
      dAct.angle += (dAct.targetAngle - dAct.angle) * k;
      dAct.pointer.rotation.y = -dAct.angle;
      busy = true;
    }
    const flag = zoneActors.get('flag');
    if (flag?.group.visible) {
      flag.group.position.lerp(flag.targetPos, k);
      if (!fast) {
        flag.cloth.rotation.y = Math.sin(tSec * 3.2) * 0.18;
        busy = true;
      }
    }

    // Active combat & iconic cinematic animations (lunges, arrows, beams, vortices, vines, wards, shadow flips, dawn)
    for (let i = activeAnims.length - 1; i >= 0; i--) {
      const an = activeAnims[i];
      an.t += dt;
      busy = true;
      if (an.t < 0) continue;
      const p = Math.min(1, an.t / an.dur);
      if (an.kind === 'lunge') {
        const wave = Math.sin(p * Math.PI);
        an.actor.lungeOffset.set(an.delta.x * wave, wave * 0.85, an.delta.z * wave);
        if (p >= 1) { an.actor.lungeOffset.set(0, 0, 0); activeAnims.splice(i, 1); }
      } else if (an.kind === 'arrow') {
        an.grp.visible = true;
        const arc = an.arc ?? 2.1;
        const cur = an.from.clone().lerp(an.to, p);
        cur.y += 0.4 + Math.sin(p * Math.PI) * arc;
        const nxtP = Math.min(1, p + 0.05);
        const nxt = an.from.clone().lerp(an.to, nxtP);
        nxt.y += 0.4 + Math.sin(nxtP * Math.PI) * arc;
        an.grp.position.copy(cur);
        an.grp.lookAt(nxt);
        if (an.t >= (an.nextTrail || 0) && p < 0.96) {
          an.nextTrail = an.t + 0.032;
          spawnBurst(cur.x, cur.y, cur.z, an.trailColor || 0x7effc6, 2, 0.45, 0.35);
        }
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'beam') {
        const fade = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
        const sc = 0.72 + p * 0.55;
        an.grp.scale.set(sc, 1, sc);
        an.grp.rotation.y = p * 2.2;
        an.outerMat.opacity = 0.52 * fade;
        an.innerMat.opacity = 0.42 * fade;
        an.ring.scale.setScalar(0.85 + p * 1.45);
        an.ringMat.opacity = 0.68 * fade;
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'vortex') {
        for (const it of an.items) {
          const lp = Math.max(0, Math.min(1, (p - it.delay) / Math.max(0.1, 1 - it.delay)));
          const r = it.rad * (1 - lp * 0.52);
          const ang = it.ang0 + lp * it.spin;
          it.mesh.position.set(Math.cos(ang) * r, lp * it.rise, Math.sin(ang) * r);
          const s = it.baseSize * (0.55 + Math.sin(lp * Math.PI) * 0.95);
          it.mesh.scale.set(s, s, 1);
          it.mesh.material.opacity = Math.sin(lp * Math.PI) * 0.9;
        }
        if (p >= 1) {
          fxGroup.remove(an.grp);
          an.items.forEach(it => it.mesh.material.dispose());
          activeAnims.splice(i, 1);
        }
      } else if (an.kind === 'vines') {
        const cinch = p < 0.45 ? 1.55 - (p / 0.45) * 0.62 : 0.93;
        const fade = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
        for (const c of an.coils) {
          c.mesh.scale.setScalar(cinch);
          c.mesh.rotation.z = p * (c.idx % 2 ? 3.8 : -3.4);
          c.mesh.position.y = c.baseY + Math.sin(p * Math.PI) * 0.35;
          c.mesh.material.opacity = 0.9 * fade;
        }
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'ward') {
        const sc = 0.55 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 0.68;
        const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
        an.grp.scale.setScalar(sc);
        an.grp.rotation.y = p * 2.6;
        an.domeMat.opacity = 0.44 * fade;
        an.rimMat.opacity = 0.88 * fade;
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'shadowFlip') {
        const lift = p < 0.32 ? p / 0.32 : (p < 0.76 ? 1 : 1 - (p - 0.76) / 0.24);
        const flipP = Math.max(0, Math.min(1, (p - 0.16) / 0.44));
        const easeFlip = flipP * flipP * (3 - 2 * flipP);
        an.grp.position.y = 0.24 + lift * 1.85;
        an.cardMesh.rotation.x = Math.PI / 2 - easeFlip * Math.PI;
        an.cardMesh.rotation.z = Math.sin(p * Math.PI) * 0.18;
        an.grp.scale.setScalar(0.95 + lift * 0.26);
        const fade = p < 0.78 ? 1 : 1 - (p - 0.78) / 0.22;
        an.mats.forEach(m => { m.opacity = 0.94 * fade; });
        an.auraMat.opacity = 0.85 * fade;
        if (an.t >= (an.nextTrail || 0) && p < 0.8) {
          an.nextTrail = an.t + 0.08;
          spawnBurst(an.grp.position.x, an.grp.position.y, an.grp.position.z, 0xc23bff, 3, 1.1, 0.7);
        }
        if (p >= 1) {
          spawnBurst(an.grp.position.x, an.grp.position.y, an.grp.position.z, 0xb83dff, 16, 2.2, 1.3);
          fxGroup.remove(an.grp);
          disposeGroupTree(an.grp);
          activeAnims.splice(i, 1);
        }
      } else if (an.kind === 'cineLight') {
        if (cineLight) cineLight.intensity = Math.sin(p * Math.PI) * an.peak;
        if (p >= 1) { if (cineLight) cineLight.intensity = 0; activeAnims.splice(i, 1); }
      } else if (an.kind === 'dawn') {
        dawnLight.intensity = Math.sin(p * Math.PI) * 5.5;
        dawnLight.position.x = -10 + p * 20;
        if (p >= 1) { dawnLight.intensity = 0; activeAnims.splice(i, 1); }
      }
    }

    // Particles, Shockwaves & Floating Damage Numbers
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += dt;
      busy = true;
      if (pt.life >= pt.maxLife) {
        fxGroup.remove(pt.mesh);
        pt.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      const r = 1 - pt.life / pt.maxLife;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.03, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.material.opacity = r * 0.92;
      const sz = (pt.baseSize || 0.26) * (0.45 + r * 0.85);
      pt.mesh.scale.set(sz, sz, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life += dt;
      busy = true;
      const p = sw.life / sw.dur;
      if (p >= 1) {
        fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        shockwaves.splice(i, 1);
        continue;
      }
      const s = sw.dome ? (0.8 + p * 0.55) : (0.35 + p * sw.maxRadius);
      sw.mesh.scale.setScalar(s);
      sw.mesh.material.opacity = (sw.dome ? 0.58 : 0.88) * (1 - p);
    }

    for (let i = floatLabels.length - 1; i >= 0; i--) {
      const fl = floatLabels[i];
      fl.life += dt;
      busy = true;
      const p = fl.life / fl.dur;
      if (p >= 1) {
        fxGroup.remove(fl.sprite);
        fl.tex.dispose();
        fl.sprite.material.dispose();
        floatLabels.splice(i, 1);
        continue;
      }
      fl.sprite.position.y += dt * 1.15;
      fl.sprite.material.opacity = p < 0.2 ? p * 5 : 1 - (p - 0.2) / 0.8;
    }

    // Scenario & Active Location ambient life (fireflies/wind, Anduin river & reeds, Dol Guldur flames, marsh wisps, enchanted stream)
    if (!fast) {
      const arr = motes.geometry.attributes.position.array;
      for (let i = 0; i < moteData.length; i++) {
        const md = moteData[i];
        if (moteDriftX) {
          md.x += moteDriftX * dt * (0.7 + md.speed * 0.5);
          if (md.x > 13) md.x = -13;
        }
        arr[i * 3] = md.x + Math.sin(tSec * md.speed + md.phase) * 0.65;
        arr[i * 3 + 1] = md.y + Math.cos(tSec * md.speed * 0.8 + md.phase) * 0.45;
      }
      motes.geometry.attributes.position.needsUpdate = true;
      if (waterMesh.visible) {
        waterMesh.position.z = -15.5 + Math.sin(tSec * 1.1) * 0.25;
      }
      if (activeTheme === 1) {
        if (locFx.anduinRip?.material?.map) locFx.anduinRip.material.map.offset.x = (tSec * 0.08) % 1;
        for (const rn of reedNodes) rn.grp.rotation.z = Math.sin(tSec * 1.6 + rn.phase) * 0.09;
      }
      if (activeTheme === 2) {
        const boost = activeLocId === 114 ? 1.45 : 1;
        torchA.intensity = (3.1 + Math.sin(tSec * 13) * 0.5 + Math.cos(tSec * 23) * 0.25) * boost;
        torchB.intensity = (3.1 + Math.cos(tSec * 15) * 0.5 + Math.sin(tSec * 19) * 0.25) * boost;
        for (const bf of brazierFlames) {
          const flk = 0.85 + Math.sin(tSec * 14 + bf.phase) * 0.22 + Math.cos(tSec * 21 + bf.phase) * 0.12;
          bf.outer.scale.set(1, flk * boost, 1);
          bf.inner.scale.set(1, (0.9 + Math.cos(tSec * 17 + bf.phase) * 0.2) * boost, 1);
        }
      }
      if (locFx.streamFx?.visible && locFx.streamTex) {
        locFx.streamTex.offset.x = (tSec * 0.16) % 1;
      }
      if (locFx.necroFx?.visible && locFx.necroRing) {
        locFx.necroRing.rotation.z = tSec * 0.25;
        locFx.necroRing.material.opacity = 0.28 + Math.sin(tSec * 2.4) * 0.14;
      }
      if (locFx.wispFx?.visible) {
        for (const wn of wispNodes) {
          wn.sp.position.x = wn.bx + Math.sin(tSec * 0.9 + wn.phase) * 0.8;
          wn.sp.position.y = 0.75 + Math.sin(tSec * 1.7 + wn.phase) * 0.35;
          wn.sp.position.z = wn.bz + Math.cos(tSec * 0.8 + wn.phase) * 0.6;
        }
      }
      busy = true;
    }

    renderer.render(scene, camera);
    if (busy) ensureLoop();
  }

  function boot() {
    if (!hasThree) return;
    const origCanvas = document.querySelector?.('#world');
    if (!origCanvas || typeof origCanvas.getContext !== 'function') return;
    let canvas = origCanvas;
    if (origCanvas.parentNode && typeof document.createElement === 'function') {
      const fresh = document.createElement('canvas');
      fresh.id = 'world';
      fresh.setAttribute('aria-hidden', 'true');
      origCanvas.parentNode.replaceChild(fresh, origCanvas);
      canvas = fresh;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
      if (canvas !== origCanvas && canvas.parentNode) canvas.parentNode.replaceChild(origCanvas, canvas);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth || 1280, window.innerHeight || 800);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 800), 0.3, 90);
    camPos = new THREE.Vector3(0, 11.4, 9.8);
    camLook = new THREE.Vector3(0, 0, 0.95);
    targetCamPos = camPos.clone();
    targetCamLook = camLook.clone();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    initSharedAssets();
    loadEmbeddedPortraits();
    buildEnvironment();
    bindEvents(canvas);
    document.body.classList.add('webgl3d');
    ready = true;

    document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureLoop(); });
    sync();
  }

  function stats() {
    return {
      ready,
      board3d: isBoard3D(),
      cards: actors.size,
      handCards: [...actors.values()].filter(a => a.isHand).length,
      clickables: clickables.length,
      anims: activeAnims.length + particles.length + shockwaves.length + floatLabels.length,
      theme: activeTheme,
      activeLoc: activeLocId,
      portraitsLoaded: portraitUrls.size,
      portraitsDecoded: portraitImgs.size,
      arenasLoaded: arenaUrls.size,
      arenasDecoded: arenaImgs.size,
      cineCount,
      camCueActive: !!camCue,
      camPreset,
      userZoom: +userZoom.toFixed(3),
      userPanX: +userPanX.toFixed(3),
      userPanZ: +userPanZ.toFixed(3),
      hudFolded,
      v2Entities: lastV2Projection ? Object.keys(lastV2Projection.state.entities).length : 0
    };
  }

  function syncV2Bridge() {
    if (typeof EngineV2 !== 'undefined' && EngineV2.projectLiveTableToV2 && S) {
      lastV2Projection = EngineV2.projectLiveTableToV2(S, {
        combatTarget: P?.enemy || null,
        isCoop: typeof duoPlaying !== 'undefined' && !!duoPlaying
      });
    } else {
      lastV2Projection = null;
    }
    return lastV2Projection;
  }

  return { boot, sync: () => { syncV2Bridge(); return sync(); }, enqueueEvents, playSoloFx, previewCinematic, setHudFolded, isBoard3D, isReady: () => ready, getV2Projection: () => lastV2Projection || syncV2Bridge(), stats };
})();
if (typeof window !== 'undefined') window.Stage3D = Stage3D;

// Hook cleanly into UI lifecycle & scene events without altering rules engine determinism
{
  defaults8.table3d = true;
  if (prefs.table3d === undefined) prefs.table3d = true;

  const baseApplyPrefs = applyPrefs;
  applyPrefs = function () {
    baseApplyPrefs();
    Stage3D.sync();
  };

  const basePaint = paint;
  paint = function (animate = true) {
    basePaint(animate);
    Stage3D.sync();
  };

  const baseEffects = effects;
  effects = function (before, oldCards) {
    if (Stage3D.isBoard3D()) {
      Stage3D.playSoloFx(S?.fx);
      return;
    }
    return baseEffects(before, oldCards);
  };

  const baseDbBegin = dbBegin;
  dbBegin = function (x) {
    baseDbBegin(x);
    Stage3D.sync();
  };

  const baseShowDuo = showDuo;
  showDuo = function () {
    baseShowDuo();
    Stage3D.sync();
  };

  const baseLockDuo = lockDuo;
  lockDuo = function () {
    baseLockDuo();
    Stage3D.sync();
  };

  const baseMain8 = main8;
  main8 = function () {
    baseMain8();
    Stage3D.sync();
  };

  const baseShowSetup = showSetup;
  showSetup = function (move = false) {
    baseShowSetup(move);
    Stage3D.sync();
  };

  const baseRenderLobby = renderLobby;
  renderLobby = function () {
    baseRenderLobby();
    Stage3D.sync();
  };

  const baseShowRest = showRest;
  showRest = function (persist = true) {
    baseShowRest(persist);
    Stage3D.sync();
  };

  const baseResolveWithScenes = resolveWithScenes;
  resolveWithScenes = function (run) {
    const captured = [];
    baseResolveWithScenes(() => {
      const prev = sceneListener;
      sceneListener = e => { captured.push(e); if (prev) prev(e); };
      run();
    });
    Stage3D.enqueueEvents(captured);
  };

  const basePresentScenes = presentScenes;
  presentScenes = function (list, demo = false) {
    if (demo && list?.length) Stage3D.enqueueEvents([list[0]]);
    basePresentScenes(list, demo);
  };

  const baseReplayScene = replayScene;
  replayScene = function () {
    if (lastScenes.length) Stage3D.enqueueEvents(lastScenes);
    baseReplayScene();
  };

  const baseSettings8 = settings8;
  settings8 = function () {
    baseSettings8();
    if (typeof modal.innerHTML === 'string') {
      const marker = '<div class="cap">Grafis dan aksesibilitas</div>';
      const btnHtml = `<button class="toggle8" data-act="v8-set-table3d" aria-pressed="${!!prefs.table3d}"><span>Meja 3D (Three.js)<small>Meja kayu 3D interaktif, pencahayaan skenario, token fisik, dan animasi hidup</small></span><i></i></button>`;
      modal.innerHTML = modal.innerHTML.replace(marker, marker + btnHtml);
    }
  };

  const baseAction = action;
  action = function (a) {
    if (a === 'toggle-3d') {
      prefs.table3d = !prefs.table3d;
      applyPrefs();
      return;
    }
    return baseAction(a);
  };

  Stage3D.boot();
}
