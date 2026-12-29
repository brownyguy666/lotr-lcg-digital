// Expansion Pack Classification Catalog & Toggle Manager (MEC101–MEC115)
// Persistent toggle store ready for modular expansion loading (Dark of Mirkwood, MEC103–106, etc.)
paths.pack8 = 'M12 2 3 6.5v11L12 22l9-4.5v-11L12 2ZM3 6.5 12 11l9-4.5M12 11v11M7.5 4.25 16.5 8.75';

const ExpansionPack = (() => {
  const STORE_KEY = 'lotr-expansions-v1';

  const TAG_META = {
    scenario: { label: 'Skenario', cls: 't-scenario' },
    campaign: { label: 'Kampanye', cls: 't-campaign' },
    hero:     { label: 'Hero', cls: 't-hero' },
    player:   { label: 'Kartu Pemain', cls: 't-player' },
    starter:  { label: 'Dek Pemula', cls: 't-starter' },
    saga:     { label: 'Saga', cls: 't-saga' }
  };

  const CATALOG = [
    {
      id: 'mec101', sku: 'MEC101', name: 'Revised Core Set',
      category: 'core', tags: ['scenario', 'campaign', 'hero', 'player'],
      status: 'installed', required: true,
      heroes: 12, scenarios: 3, uniqueCards: 138,
      desc: 'Paket dasar wajib: 12 pahlawan ikonik, dek 4 bidang, 3 skenario, dan Kampanye Mirkwood Paths (Bab 1–3).',
      detail: '<b>Skenario:</b> Passage Through Mirkwood · Journey Along the Anduin · Escape from Dol Guldur.'
    },
    {
      id: 'mec102', sku: 'MEC102', name: 'The Dark of Mirkwood',
      category: 'scenario', tags: ['scenario', 'campaign'],
      status: 'installed', required: false,
      heroes: 0, scenarios: 2, uniqueCards: 51,
      desc: 'Paket skenario tambahan berisi 2 petualangan baru + ekstensi Kampanye Mirkwood Paths (Bab 4–5) atau Mini-Kampanye 2 bab.',
      detail: '<b>Skenario:</b> The Oath (3 tahap) · The Caves of Nibin-dûm (4 tahap) · 6 Boon · 3 Burden.'
    },
    {
      id: 'mec103', sku: 'MEC103', name: 'Dwarves of Durin',
      category: 'hero', tags: ['starter', 'hero', 'player'],
      status: 'installed', required: false,
      heroes: 4, scenarios: 0, uniqueCards: 28,
      desc: 'Dek pemula bertema Dwarf (53 kartu siap main + kartu tambahan) dengan sinergi penambangan dek & bonus pasukan Dwarf.',
      detail: '<b>Hero (4):</b> Dáin Ironfoot (Leadership) · Ori (Lore) · Bifur (Lore) · Nori (Spirit) · 24 kartu pemain baru + dek 50 kartu resmi.'
    },
    {
      id: 'mec104', sku: 'MEC104', name: 'Elves of Lórien',
      category: 'hero', tags: ['starter', 'hero', 'player'],
      status: 'installed', required: false,
      heroes: 4, scenarios: 0, uniqueCards: 28,
      desc: 'Dek pemula bertema Silvan / Wood-elves yang lincah — memicu efek masuk meja lalu menarik sekutu kembali ke tangan.',
      detail: '<b>Hero (4):</b> Celeborn (Leadership) · Galadriel (Spirit) · Haldir of Lórien (Lore) · Elrond (Lore) · 24 kartu pemain baru + dek 50 kartu resmi.'
    },
    {
      id: 'mec105', sku: 'MEC105', name: 'Defenders of Gondor',
      category: 'hero', tags: ['starter', 'hero', 'player'],
      status: 'installed', required: false,
      heroes: 5, scenarios: 0, uniqueCards: 28,
      desc: 'Dek pemula bertema Gondor dengan mekanik pertahanan kokoh dan efek Valour yang menguat saat ancaman ≥ 40.',
      detail: '<b>Hero (5):</b> Boromir · Prince Imrahil (Leadership) · Mablung · Beregond (Tactics) · Faramir (Lore) · 23 kartu pemain baru + dek 50 kartu resmi.'
    },
    {
      id: 'mec106', sku: 'MEC106', name: 'Riders of Rohan',
      category: 'hero', tags: ['starter', 'hero', 'player'],
      status: 'installed', required: false,
      heroes: 4, scenarios: 0, uniqueCards: 28,
      desc: 'Dek pemula bertema kavaleri Rohan yang agresif — memanggil sekutu cepat dan memicu bonus saat sekutu meninggalkan meja.',
      detail: '<b>Hero (4):</b> Éomer · Hirgon (Tactics) · Lothíriel · Fastred (Spirit) · 24 kartu pemain baru + dek 50 kartu resmi.'
    },
    {
      id: 'mec107', sku: 'MEC107', name: 'Angmar Awakened Hero Expansion',
      category: 'hero', tags: ['hero', 'player'],
      status: 'installed', required: false,
      heroes: 8, scenarios: 0, uniqueCards: 75,
      desc: 'Ekspansi Hero & kartu pemain untuk arketipe Dúnedain (menahan musuh terlibat), Noldor (buang kartu & main dari tumpukan buang), Valour, dan Misi Sampingan Pemain (Player Side Quest).',
      detail: '<b>Hero (8):</b> Amarthiúl · Halbarad (Leadership) · Aragorn · Dori (Tactics) · Arwen Undómiel · Merry (Spirit) · Erestor · Rossiel (Lore) · 5 Misi Sampingan · 2 Dek Rekomendasi (Dúnedain Rangers & Elves of Rivendell).'
    },
    {
      id: 'mec108', sku: 'MEC108', name: 'Angmar Awakened Campaign Expansion',
      category: 'scenario', tags: ['scenario', 'campaign'],
      status: 'installed', required: false,
      heroes: 0, scenarios: 9, uniqueCards: 201,
      desc: 'Ekspansi Kampanye 9 skenario penuh di wilayah Utara melawan kebangkitan bayangan Angmar — lengkap dengan Time X, Orc Deck, Siang/Malam, Capture X, lokasi Safe, Thaurdir, dan Reanimated Dead.',
      detail: '<b>Skenario (9):</b> Intruders in Chetwood · The Weather Hills · Deadmen’s Dike · The Wastes of Eriador · Escape from Mount Gram · Across the Ettenmoors · The Treachery of Rhudaur · The Battle of Carn Dûm · The Dread Realm · <b>Kampanye 9 Bab</b> + 39 kartu Boon/Burden.'
    },
    {
      id: 'mec109', sku: 'MEC109', name: 'The Fellowship of the Ring (Saga)',
      category: 'saga', tags: ['saga', 'scenario', 'campaign', 'hero', 'player', 'starter'],
      status: 'installed', required: false,
      heroes: 7, scenarios: 6, uniqueCards: 175,
      desc: 'Ekspansi Saga Bagian 1 (175 kartu lengkap): ikuti perjalanan Cincin dari Shire, Bree, Weathertop, Sungai Bruinen, Gerbang Durin, Tambang Moria, hingga Amon Hen bersama Frodo sebagai Ring-bearer & The One Ring!',
      detail: '<b>Hero (7):</b> Frodo Baggins (2 versi Fellowship) · Sam Gamgee · Merry · Fatty Bolger · Pippin · Gandalf (Neutral) · <b>6 Skenario Saga + Kampanye 6 Bab</b> · 2 Dek Starter resmi (<i>Stealth and Steadfastness</i> &amp; <i>Wisdom and Wizardry</i>).'
    },
    {
      id: 'mec110', sku: 'MEC110', name: 'Dream-chaser Hero Expansion',
      category: 'hero', tags: ['starter', 'hero', 'player'],
      status: 'installed', required: false,
      heroes: 8, scenarios: 0, uniqueCards: 75,
      desc: 'Ekspansi Hero & kartu pemain bertema pelaut Grey Havens, Noldor (sinergi kartu teratas buangan), Gondor (pembayaran 1 pahlawan tunggal), kavaleri bermount, serta aksi grup lintas pemain.',
      detail: '<b>Hero (8):</b> Denethor · Elfhelm (Leadership) · Na’asiyah · Prince Imrahil (Tactics) · Círdan the Shipwright · Lanwyn (Spirit) · Argalad · Galdor of the Havens (Lore) · 67 kartu pemain baru (termasuk <i>Narya</i> &amp; <i>Strider</i>) · 2 Dek Starter resmi (<i>Ruling Steward</i> &amp; <i>Elf-friend</i>).'
    },
    {
      id: 'mec111', sku: 'MEC111', name: 'Dream-chaser Campaign Expansion',
      category: 'scenario', tags: ['scenario', 'campaign'],
      status: 'next', required: false,
      heroes: 0, scenarios: 9, uniqueCards: 115,
      desc: 'Ekspansi Kampanye 9 skenario pelayaran laut lengkap dengan mekanik kapal (Ship-Objective) dan navigasi.',
      detail: '<b>Isi:</b> 9 skenario pelayaran + kartu Kampanye, Boon, dan Burden.'
    },
    {
      id: 'mec112', sku: 'MEC112', name: 'The Two Towers (Saga)',
      category: 'saga', tags: ['saga', 'scenario', 'campaign', 'hero', 'player'],
      status: 'planned', required: false,
      heroes: 6, scenarios: 6, uniqueCards: 95,
      desc: 'Ekspansi Saga Bagian 2: Helm’s Deep, Fangorn, Isengard, hingga perjalanan Frodo & Sam menuju Cirith Ungol.',
      detail: '<b>Isi:</b> 6 skenario Saga + Hero Ent/Rohan/Gondor + kelanjutan Kampanye Saga.'
    },
    {
      id: 'mec113', sku: 'MEC113', name: 'The Return of the King (Saga)',
      category: 'saga', tags: ['saga', 'scenario', 'campaign', 'hero', 'player'],
      status: 'planned', required: false,
      heroes: 6, scenarios: 6, uniqueCards: 95,
      desc: 'Ekspansi Saga Bagian 3: Pengepungan Gondor, Padang Pelennor, Gerbang Hitam, dan Gunung Doom.',
      detail: '<b>Isi:</b> 6 skenario penutup Saga + Hero legendaris + resolusi akhir Kampanye Saga.'
    },
    {
      id: 'mec114', sku: 'MEC114', name: 'Ered Mithrin Hero Expansion',
      category: 'hero', tags: ['hero', 'player'],
      status: 'planned', required: false,
      heroes: 8, scenarios: 0, uniqueCards: 75,
      desc: 'Ekspansi Hero & kartu pemain bertema Dale, Woodmen, dan Beorning (8 Hero + 201 kartu, termasuk keyword Guarded (X) & Encounter).',
      detail: '<b>Isi:</b> 8 Hero + 201 kartu pemain + 2 dek rekomendasi Dale & Woodmen.'
    },
    {
      id: 'mec115', sku: 'MEC115', name: 'Ered Mithrin Campaign Expansion',
      category: 'scenario', tags: ['scenario', 'campaign'],
      status: 'planned', required: false,
      heroes: 0, scenarios: 9, uniqueCards: 115,
      desc: 'Ekspansi Kampanye 9 skenario ekspedisi ke Pegunungan Kelabu (Ered Mithrin) menghadapi naga dan gua kuno.',
      detail: '<b>Isi:</b> 9 skenario + kartu Kampanye Wilderland, Boon, dan Burden.'
    }
  ];

  let filterTab = 'all';

  function loadEnabled() {
    const base = { mec101: true, mec102: true, mec103: true, mec104: true, mec105: true, mec106: true, mec107: true, mec108: true, mec109: true, mec110: true };
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') Object.assign(base, saved);
    } catch {}
    base.mec101 = true; // Core Set is always active
    return base;
  }

  function saveEnabled(map) {
    map.mec101 = true;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch {}
  }

  function isEnabled(id) {
    if (id === 'mec101') return true;
    return !!loadEnabled()[id];
  }

  function refreshHostView() {
    try {
      if (!isEnabled('mec102')) {
        if (typeof buildState !== 'undefined' && buildState && !buildState.campMode && (buildState.sc === 3 || buildState.sc === 4)) buildState.sc = 0;
        if (typeof buildState !== 'undefined' && buildState && (buildState.campMode === 'mirkwood5' || buildState.campMode === 'mini')) buildState.campMode = 'core';
        if (typeof lobby !== 'undefined' && lobby && !lobby.previous && (lobby.sc === 3 || lobby.sc === 4)) { lobby.sc = 0; lobby.campaign = false; }
      }
      if (!isEnabled('mec108')) {
        if (typeof buildState !== 'undefined' && buildState && !buildState.campMode && buildState.sc >= 5 && buildState.sc <= 13) buildState.sc = 0;
        if (typeof buildState !== 'undefined' && buildState && buildState.campMode === 'angmar9') { buildState.campMode = 'core'; buildState.sc = 0; }
        if (typeof lobby !== 'undefined' && lobby && !lobby.previous && ((lobby.sc >= 5 && lobby.sc <= 13) || lobby.campMode === 'angmar9')) { lobby.sc = 0; lobby.campaign = false; lobby.campMode = null; }
      }
      if (!isEnabled('mec109')) {
        if (typeof buildState !== 'undefined' && buildState && !buildState.campMode && buildState.sc >= 14 && buildState.sc <= 19) buildState.sc = 0;
        if (typeof buildState !== 'undefined' && buildState && buildState.campMode === 'fellowship6') { buildState.campMode = 'core'; buildState.sc = 0; }
        if (typeof lobby !== 'undefined' && lobby && !lobby.previous && ((lobby.sc >= 14 && lobby.sc <= 19) || lobby.campMode === 'fellowship6')) { lobby.sc = 0; lobby.campaign = false; lobby.campMode = null; }
      }
      if (typeof buildState !== 'undefined' && buildState && Array.isArray(buildState.ids) && typeof packEnabled === 'function') {
        const kept = buildState.ids.filter(id => id != null && C[id] && packEnabled(C[id].pack));
        if (kept.length !== buildState.ids.length) {
          buildState.ids = kept;
          if (buildState.step > 0 && kept.length < 3) buildState.step = 0;
          if (buildState.style !== 'custom') buildState.style = 'auto';
        }
      }
      if (typeof lobby !== 'undefined' && lobby && !lobby.previous && Array.isArray(lobby.seats) && typeof packEnabled === 'function') {
        const pool = typeof allHeroIds === 'function' ? allHeroIds() : C.slice(0, 12).map((_, i) => i);
        const used = new Set();
        for (const seat of lobby.seats) {
          let changed = false;
          seat.ids = seat.ids.map(id => {
            if (id != null && C[id] && packEnabled(C[id].pack) && !used.has(id)) { used.add(id); return id; }
            changed = true;
            const rep = pool.find(k => !used.has(k));
            if (rep != null) used.add(rep);
            return rep ?? 0;
          });
          if (changed && typeof rebuildSeat === 'function') { seat.auto = true; seat.name = 'Otomatis'; rebuildSeat(seat); }
        }
      }
      if (typeof ed !== 'undefined' && ed && typeof renderPool === 'function') renderPool();
      else if (typeof selecting !== 'undefined' && selecting && !inHub && typeof showSetup === 'function' && !duoPlaying && !lobby) showSetup();
      else if (typeof lobby !== 'undefined' && lobby && !duoPlaying && !inHub && typeof renderLobby === 'function') renderLobby();
    } catch {}
  }

  function toggle(id) {
    const item = CATALOG.find(x => x.id === id);
    if (!item || item.required) return;
    const map = loadEnabled();
    map[id] = !map[id];
    saveEnabled(map);
    refreshHostView();
    open(filterTab);
  }

  function applyPreset(kind) {
    const map = { mec101: true, mec102: false, mec103: false, mec104: false, mec105: false, mec106: false, mec107: false, mec108: false, mec109: false, mec110: false };
    if (kind === 'nextwave') {
      for (const id of ['mec102', 'mec103', 'mec104', 'mec105', 'mec106', 'mec107', 'mec108', 'mec109', 'mec110']) map[id] = true;
    } else if (kind === 'all') {
      for (const item of CATALOG) map[item.id] = true;
    }
    saveEnabled(map);
    refreshHostView();
    open(filterTab);
  }

  function activeIds() {
    const map = loadEnabled();
    return CATALOG.filter(c => map[c.id]).map(c => c.id);
  }

  function matchesFilter(item, tab) {
    if (tab === 'all') return true;
    if (tab === 'next') return item.status === 'installed' || item.status === 'next';
    if (tab === 'scenario') return item.tags.includes('scenario') || item.tags.includes('campaign');
    if (tab === 'hero') return item.tags.includes('hero') || item.tags.includes('starter') || item.tags.includes('player');
    if (tab === 'saga') return item.category === 'saga';
    return true;
  }

  function statusBadge(st) {
    if (st === 'installed') return '<span class="expStatus installed">✓ Terpasang</span>';
    if (st === 'next') return '<span class="expStatus next">🔨 Tahap Berikutnya</span>';
    return '<span class="expStatus planned">📋 Katalog Drive</span>';
  }

  function open(tab = filterTab) {
    filterTab = tab;
    const map = loadEnabled();
    const activeItems = CATALOG.filter(c => map[c.id]);
    const totalHeroes = activeItems.reduce((s, x) => s + x.heroes, 0);
    const totalScenarios = activeItems.reduce((s, x) => s + x.scenarios, 0);

    const tabs = [
      ['all', `Semua (${CATALOG.length})`],
      ['next', '⭐ Terpasang & Berikutnya (11)'],
      ['scenario', '🗺️ Skenario & Kampanye'],
      ['hero', '⚔️ Hero & Dek Pemula'],
      ['saga', '📖 Saga (3)']
    ];
    const tabsHtml = `<div class="expTabs">${tabs.map(([id, lbl]) =>
      `<button type="button" data-act="exp-tab-${id}" aria-pressed="${tab === id}">${lbl}</button>`
    ).join('')}</div>`;

    const visible = CATALOG.filter(item => matchesFilter(item, tab));
    const cardsHtml = `<div class="expList">${visible.map(item => {
      const on = !!map[item.id];
      const tagsHtml = item.tags.map(t => `<span class="expTag ${TAG_META[t].cls}">${TAG_META[t].label}</span>`).join('');
      return `<article class="expCard ${on ? 'on' : ''} ${item.status === 'next' ? 'nextWave' : ''}">
        <div class="expHead">
          <div>
            <span class="expSku">${item.sku}</span>${statusBadge(item.status)}
            <h3 class="expTitle">${attr(item.name)}</h3>
          </div>
          <button type="button" class="expSwitch" data-act="exp-toggle-${item.id}" aria-pressed="${on}" ${item.required ? 'disabled title="Paket dasar wajib aktif"' : 'title="Aktifkan / nonaktifkan ekspansi"'} aria-label="Toggle ${attr(item.name)}"><i></i></button>
        </div>
        <div class="expTags">${tagsHtml}</div>
        <p class="expDesc">${item.desc}</p>
        <div class="expDetail">${item.detail}</div>
      </article>`;
    }).join('')}</div>`;

    const intro = `<div class="expIntro">
      <p>Klasifikasi resmi <b>MEC101–MEC115</b> dari koleksi Google Drive-mu. Aktifkan toggle untuk memilih paket yang ikut masuk ke pool Hero, Dek, Skenario, dan Kampanye. <b>MEC102–110</b> (<i>The Dark of Mirkwood</i>, 4 Dek Starter, <i>Angmar Awakened</i>, <i>The Fellowship of the Ring Saga</i>, &amp; <i>Dream-chaser Hero Expansion</i>) sudah terpasang penuh!</p>
      <div class="expQuickBtns">
        ${btn('exp-preset-nextwave', '⭐ Aktifkan MEC102–110', 'dbGold')}
        ${btn('exp-preset-core', 'Hanya Core Set', 'choice')}
      </div>
    </div>`;

    const summary = `<div class="expSummaryBar">
      <div>Aktif: <b>${activeItems.length}/${CATALOG.length} paket</b> · Target pool: <b>${totalHeroes} Hero</b> · <b>${totalScenarios} Skenario</b></div>
      ${btn('close', 'Selesai', 'primary')}
    </div>`;

    popup('Ekspansi & Klasifikasi Paket (MEC101–115)', intro + tabsHtml + cardsHtml + summary, 'setup8 expModal');
  }

  function handleAction(a) {
    if (a === 'exp-open') { open(filterTab); return true; }
    if (a.startsWith('exp-tab-')) { open(a.slice(8)); return true; }
    if (a.startsWith('exp-toggle-')) { toggle(a.slice(11)); return true; }
    if (a === 'exp-preset-nextwave') { applyPreset('nextwave'); return true; }
    if (a === 'exp-preset-core') { applyPreset('core'); return true; }
    return false;
  }

  function stats() {
    const ids = activeIds();
    return {
      totalCatalog: CATALOG.length,
      activeCount: ids.length,
      activeIds: ids
    };
  }

  return {
    CATALOG,
    TAG_META,
    isEnabled,
    toggle,
    applyPreset,
    activeIds,
    open,
    handleAction,
    stats
  };
})();
if (typeof window !== 'undefined') window.ExpansionPack = ExpansionPack;

// Hook cleanly into Title Screen, Hub Menu, Setup/Lobby, and Action dispatcher
{
  const baseMain8 = main8;
  main8 = function () {
    baseMain8();
    const splash = app.querySelector?.('.splash8');
    if (splash && !splash.querySelector('[data-act="exp-open"]')) {
      const st = ExpansionPack.stats();
      splash.insertAdjacentHTML('beforeend', btn('exp-open', icon('pack8') + ` Ekspansi & Paket · ${st.activeCount}/${st.totalCatalog}`, 'practice8 expTitleBtn'));
    }
  };

  const baseHubControls = hubControls;
  hubControls = function () {
    return btn('exp-open', icon('pack8') + ' Ekspansi & Paket (MEC101–115)', 'choice') + baseHubControls();
  };

  const baseRenderLobby = renderLobby;
  renderLobby = function () {
    baseRenderLobby();
    const tools = app.querySelector?.('.duoNav .miniTools');
    if (tools && !tools.querySelector('[data-act="exp-open"]')) {
      tools.insertAdjacentHTML('beforeend', btn('exp-open', icon('pack8') + ' Ekspansi', 'quiet'));
    }
  };

  const baseAction = action;
  action = function (a) {
    if (typeof a === 'string' && a.startsWith('exp-')) {
      if (ExpansionPack.handleAction(a)) return;
    }
    return baseAction(a);
  };
}
