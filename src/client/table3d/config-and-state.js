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
    527: { color: 0x7a1cff, label: '👁 Daechanar', accent: '#d9a8ff', shake: 0.30 },
    616: { color: 0x7d3bff, label: '🐎 Black Rider', accent: '#d5b8ff', shake: 0.25 },
    668: { color: 0x2bd9c4, label: '🐙 Watcher in the Water', accent: '#9effef', shake: 0.29 },
    693: { color: 0xff3b14, label: '🔥 The Balrog of Moria', accent: '#ffb38a', shake: 0.34 },
    694: { color: 0xff6b2e, label: '⚔ Orc-chieftain', accent: '#ffb899', shake: 0.23 },
    722: { color: 0xd93829, label: '🛡 Uruk-hai Captain', accent: '#ffa69e', shake: 0.24 },
    744: { color: 0x9e2bff, label: '👑 The Witch-king', accent: '#e4b5ff', shake: 0.31 }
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
    575: { color: 0xff884d, label: '👑 Champion of Arnor', accent: '#ffd4bd' },
    599: { color: 0xffe699, label: "✦ Gandalf's Staff", accent: '#fff5cc' },
    602: { color: 0xffd266, label: '💍 Fellowship of the Ring', accent: '#ffefb8' },
    683: { color: 0x80e8ff, label: '🗡 Sting', accent: '#d1f7ff' },
    684: { color: 0xd4f2ff, label: '🛡 Mithril Shirt', accent: '#f0fbff' },
    685: { color: 0x99d4ff, label: '⚔ Glamdring', accent: '#dcefff' },
    686: { color: 0xffe07d, label: '👑 Andúril', accent: '#fff4c7' },
    737: { color: 0xb8f7ff, label: '🌟 Phial of Galadriel', accent: '#e8fdff' },
    743: { color: 0xffb81c, label: '💍 The One Ring', accent: '#ffe694' },
    766: { color: 0xd9c2ff, label: '🐎 Armored Destrier', accent: '#f0e6ff' },
    770: { color: 0xffe699, label: '✦ Rod of the Steward', accent: '#fff6d6' },
    784: { color: 0xff704d, label: '⚔ Raiment of War', accent: '#ffc4b3' },
    800: { color: 0x8ce8ff, label: '🐎 Windfola', accent: '#d9f8ff' },
    823: { color: 0xff5529, label: '💍 Narya · Ring of Fire', accent: '#ffc2ad' },
    824: { color: 0x70b8ff, label: '👑 Prince of Dol Amroth', accent: '#cce5ff' },
    825: { color: 0x8ce6b0, label: '🗡 Strider', accent: '#d6fae4' }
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
    'Penjara Mount Gram', 'Pegunungan Ettenmoors', 'Reruntuhan Rhudaur', 'Medan Perang Carn Dûm', 'Alam Kegelapan · Dread Realm',
    'Shire · Bag End & Buckland', 'Bree & Puncak Weathertop', 'Arungan Ford of Bruinen',
    'Hollin & Gerbang Durin', 'Tambang Gelap Moria', 'Sungai Agung & Amon Hen'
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
    175: { name: 'Crumbling Stairs', tag: 'Tangga Rapuh', fog: 0x0a131c, fogD: 0.03, amb: 0x70879e, ambI: 0.82, key: 0xd1e2f2, keyI: 1.32, rim: 0x66b8ff, rimI: 1.1, mote: 0xa3d4ff, fx: 'crag', tint: 0x3b78ad, tintOp: 0.15, drift: 0.2 },
    608: { name: 'Bag End', tag: 'Perbukitan Shire', fog: 0x0d1f14, fogD: 0.018, amb: 0xa8cc98, ambI: 1.14, key: 0xfff0c2, keyI: 2.05, rim: 0x8ef0a8, rimI: 1.05, mote: 0xffe899, fx: 'road', tint: 0xffd670, tintOp: 0.13, drift: 0.1 },
    612: { name: 'Bucklebury Ferry', tag: 'Feri Brandywine', fog: 0x081e29, fogD: 0.024, amb: 0x85b8cc, ambI: 1.0, key: 0xdcf4ff, keyI: 1.75, rim: 0x52dcff, rimI: 1.25, mote: 0xa8f0ff, fx: 'stream', tint: 0x33c4eb, tintOp: 0.16, drift: 0.45 },
    630: { name: 'Weathertop', tag: 'Puncak Amon Sûl', fog: 0x11081c, fogD: 0.031, amb: 0x7c689c, ambI: 0.82, key: 0xd8c2ff, keyI: 1.35, rim: 0xa84dff, rimI: 1.3, mote: 0xd499ff, fx: 'necro', tint: 0x8233db, tintOp: 0.18, drift: 0.3 },
    649: { name: 'Ford of Bruinen', tag: 'Banjir Bruinen', fog: 0x072433, fogD: 0.021, amb: 0x92d4eb, ambI: 1.15, key: 0xe6fbff, keyI: 2.1, rim: 0x45e3ff, rimI: 1.4, mote: 0x9ef7ff, fx: 'stream', tint: 0x2ecfff, tintOp: 0.19, drift: 0.8 },
    673: { name: 'Redhorn Pass', tag: 'Badai Caradhras', fog: 0x101c29, fogD: 0.032, amb: 0x9eb8cf, ambI: 0.96, key: 0xeaf4ff, keyI: 1.7, rim: 0x80c8ff, rimI: 1.25, mote: 0xe8f6ff, fx: 'crag', tint: 0x7ab8eb, tintOp: 0.17, drift: 1.2 },
    674: { name: 'Doors of Durin', tag: 'Gerbang Ithildin', fog: 0x061521, fogD: 0.028, amb: 0x72a6c4, ambI: 0.9, key: 0xcceeff, keyI: 1.55, rim: 0x4ee8ff, rimI: 1.35, mote: 0x99f2ff, fx: 'gate', tint: 0x3bc8eb, tintOp: 0.17, drift: 0.1 },
    699: { name: 'The Great Bridge', tag: 'Jembatan Khazad-dûm', fog: 0x1c0704, fogD: 0.03, amb: 0xa65c47, ambI: 0.85, key: 0xffb380, keyI: 1.6, rim: 0xff4019, rimI: 1.45, mote: 0xff7733, fx: 'alarm', tint: 0xff3b14, tintOp: 0.22, drift: 0.2 },
    728: { name: 'The Argonath', tag: 'Pilar Raja-Raja', fog: 0x08202e, fogD: 0.02, amb: 0x96c7db, ambI: 1.12, key: 0xfff2cf, keyI: 2.0, rim: 0x63d8ff, rimI: 1.25, mote: 0xc9f2ff, fx: 'gate', tint: 0x4ec4eb, tintOp: 0.15, drift: 0.5 }
  };
  const palettes = {
    Leadership: { top: '#885ca6', base: '#38214f', dark: '#160d22', accent: '#eccdff', glow: 0xc996ff },
    Tactics:    { top: '#b2443b', base: '#551d20', dark: '#210a0d', accent: '#ffb79c', glow: 0xff7052 },
    Spirit:     { top: '#356da8', base: '#143254', dark: '#081526', accent: '#b3deff', glow: 0x63c5ff },
    Lore:       { top: '#33835e', base: '#163f34', dark: '#081c17', accent: '#aef5c3', glow: 0x5ce09b },
    Neutral:    { top: '#8e8a79', base: '#3e4242', dark: '#171a1c', accent: '#fff0cc', glow: 0xe6d3a3 },
    Fellowship: { top: '#b88728', base: '#4d3510', dark: '#1c1205', accent: '#ffec9e', glow: 0xffcf52 },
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

