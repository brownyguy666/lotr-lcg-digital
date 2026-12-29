// Hall of Fame, Official FFG Scoring Records & 14 Middle-earth Achievements
// Pure observation & localStorage persistence layer — zero mutation of S, P, or seeded PRNG.
paths.trophy8 = 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6';

const HallOfFame = (() => {
  const KEY = 'lotr-hall-of-fame-v1';
  const ACHIEVEMENTS = [
    { id: 'first_win', icon: '⭐', title: 'Langkah Pertama', desc: 'Menangkan 1 permainan di skenario mana saja.' },
    { id: 'mirkwood_clear', icon: '🌲', title: 'Penjelajah Mirkwood', desc: 'Menangkan skenario Passage Through Mirkwood.' },
    { id: 'anduin_clear', icon: '🌊', title: 'Penakluk Sungai Anduin', desc: 'Menangkan skenario Journey Along the Anduin.' },
    { id: 'dolguldur_clear', icon: '🏰', title: 'Lolos dari Dol Guldur', desc: 'Menangkan skenario Escape from Dol Guldur.' },
    { id: 'dolguldur_solo', icon: '👑', title: 'Legenda Solo Dol Guldur', desc: 'Menangkan Escape from Dol Guldur dalam mode Solo.' },
    { id: 'standard_victor', icon: '⚔️', title: 'Tanpa Ampun (Standar)', desc: 'Menangkan skenario mana saja pada tingkat kesulitan Standar.' },
    { id: 'flawless_party', icon: '🛡️', title: 'Tak Satupun Gugur', desc: 'Menang tanpa satu pun pahlawan gugur.' },
    { id: 'gold_score', icon: '🏅', title: 'Skor Emas (< 80)', desc: 'Raih skor resmi FFG di bawah 80 saat menang.' },
    { id: 'speedrun', icon: '⚡', title: 'Serangan Kilat', desc: 'Selesaikan skenario dalam 5 ronde atau kurang.' },
    { id: 'low_threat', icon: '👁️', title: 'Bayangan Terjaga', desc: 'Menang dengan ancaman akhir tertinggi 35 atau kurang.' },
    { id: 'fellowship_win', icon: '🤝', title: 'Sumpah Persaudaraan', desc: 'Menangkan permainan Kooperatif 2–4 pemain.' },
    { id: 'online_win', icon: '🌐', title: 'Sekutu Jarak Jauh', desc: 'Menangkan permainan Kooperatif Online bersama teman.' },
    { id: 'campaign_clear', icon: '📖', title: 'Tamat Kampanye Mirkwood', desc: 'Selesaikan Bab 3 dalam mode Kampanye.' },
    { id: 'mendor_hero', icon: '🌿', title: 'Pelindung Mendor', desc: 'Tamatkan Bab 3 Kampanye dengan Mendor tetap bertahan.' },
    { id: 'oath_clear', icon: '🔥', title: 'Penjaga Sumpah', desc: 'Menangkan skenario The Oath (The Dark of Mirkwood).' },
    { id: 'nibindum_clear', icon: '💎', title: 'Penakluk Nibin-dûm', desc: 'Menangkan skenario The Caves of Nibin-dûm (The Dark of Mirkwood).' },
    { id: 'angmar_first_clear', icon: '🗡️', title: 'Penjaga Arnor', desc: 'Menangkan skenario mana saja dari ekspansi Angmar Awakened (MEC108).' },
    { id: 'carn_dum_clear', icon: '⚔️', title: 'Pahlawan Carn Dûm', desc: 'Kalahkan Thaurdir di The Battle of Carn Dûm.' },
    { id: 'dread_realm_clear', icon: '👁️', title: 'Penakluk Dread Realm', desc: 'Kalahkan Daechanar dan menangkan The Dread Realm.' },
    { id: 'angmar_campaign_clear', icon: '👑', title: 'Legenda Angmar Awakened', desc: 'Selesaikan Bab 9 dalam Kampanye Angmar Awakened.' },
    { id: 'saga_first_clear', icon: '💍', title: 'Pembawa Cincin', desc: 'Menangkan skenario Saga mana saja dari The Fellowship of the Ring (MEC109).' },
    { id: 'weathertop_clear', icon: '🗡️', title: 'Bertahan di Weathertop', desc: 'Pukul mundur The Witch-king & para Nazgûl di A Knife in the Dark.' },
    { id: 'moria_clear', icon: '🔥', title: 'Jembatan Khazad-dûm', desc: 'Lolos dari The Balrog dan menangkan Journey in the Dark.' },
    { id: 'fellowship_saga_clear', icon: '🌟', title: 'Persaudaraan Cincin', desc: 'Tamatkan Bab 6 Breaking of the Fellowship dalam Kampanye Saga.' },
    { id: 'dreamchaser_hero_win', icon: '⛵', title: 'Nakhoda Grey Havens', desc: 'Menangkan skenario mana saja memimpin pahlawan Dream-chaser (MEC110).' },
    { id: 'narya_steward_flawless', icon: '🔥', title: 'Penjaga Cincin Api', desc: 'Menang tanpa pahlawan gugur bersama Círdan the Shipwright atau Denethor (MEC110).' }
  ];

  let lastRecordedKey = '';
  let currentTab = 'overview';
  let toastEl = null;
  let toastTimer = null;

  function emptyProfile() {
    return { v: 1, games: [], unlocked: {} };
  }

  function loadProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && Array.isArray(raw.games) && raw.unlocked && typeof raw.unlocked === 'object') return raw;
    } catch {}
    return emptyProfile();
  }

  function saveProfile(prof) {
    try { localStorage.setItem(KEY, JSON.stringify(prof)); return true; } catch { return false; }
  }

  function computeOfficialScore() {
    if (!S) return 0;
    const vp = typeof victory === 'function' ? victory() : sum(S.victory || [], c => c.victory_points || 0);
    if (duoPlaying && Array.isArray(S.players)) {
      const totalThreat = sum(S.players, pl => pl.threat || 0);
      const deadThreat = sum(S.players, pl => sum(pl.dead || [], h => h.threat_cost || 0));
      const liveDmg = sum((S.team || []).filter(c => c.type === 'Hero'), h => h.d || 0);
      return totalThreat + deadThreat + liveDmg + 10 * Math.max(0, (S.round || 1) - 1) - vp;
    }
    return typeof score === 'function' ? score() : 0;
  }

  function showUnlockToast(achList) {
    if (!achList.length || typeof document === 'undefined' || !document.body?.append) return;
    const first = achList[0];
    const extra = achList.length > 1 ? ` (+${achList.length - 1} lainnya)` : '';
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'hofToast';
      toastEl.setAttribute('role', 'status');
      document.body.append(toastEl);
    }
    toastEl.innerHTML = `<span class="hofToastIcon">${first.icon}</span><div><small>🏆 Pencapaian Terbuka${extra}</small><b>${attr(first.title)}</b></div>`;
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translateX(-50%) translateY(0)';
    try { ding(784, 0.08, 0.35); setTimeout(() => ding(1046, 0.1, 0.4), 130); } catch {}
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) {
        toastEl.style.opacity = '0';
        toastEl.style.transform = 'translateX(-50%) translateY(14px)';
      }
    }, 4200);
  }

  function evaluateAchievements(prof, run) {
    const newly = [];
    const grant = id => {
      if (prof.unlocked[id]) return;
      prof.unlocked[id] = run.ts;
      const meta = ACHIEVEMENTS.find(a => a.id === id);
      if (meta) newly.push(meta);
    };
    if (run.win) {
      grant('first_win');
      if (run.sc === 0) grant('mirkwood_clear');
      if (run.sc === 1) grant('anduin_clear');
      if (run.sc === 2) grant('dolguldur_clear');
      if (run.sc === 2 && run.mode === 'solo') grant('dolguldur_solo');
      if (run.sc === 3) grant('oath_clear');
      if (run.sc === 4) grant('nibindum_clear');
      if (run.sc >= 5 && run.sc <= 13) grant('angmar_first_clear');
      if (run.sc === 12) grant('carn_dum_clear');
      if (run.sc === 13) grant('dread_realm_clear');
      if (run.campaign && run.sc === 13) grant('angmar_campaign_clear');
      if (run.sc >= 14 && run.sc <= 19) grant('saga_first_clear');
      if (run.sc === 15) grant('weathertop_clear');
      if (run.sc === 18) grant('moria_clear');
      if (run.campaign && run.sc === 19) grant('fellowship_saga_clear');
      if ((run.heroes || []).some(id => id >= 753 && id <= 760)) grant('dreamchaser_hero_win');
      if (run.deadCount === 0 && (run.heroes || []).some(id => id === 757 || id === 753)) grant('narya_steward_flawless');
      if (!run.easy) grant('standard_victor');
      if (run.deadCount === 0) grant('flawless_party');
      if (run.score < 80) grant('gold_score');
      if (run.round <= 5) grant('speedrun');
      if (run.maxThreat <= 35) grant('low_threat');
      if (run.mode === 'coop' || run.mode === 'online') grant('fellowship_win');
      if (run.mode === 'online') grant('online_win');
      if (run.campaign && run.sc === 2) {
        grant('campaign_clear');
        if (run.mendorAlive) grant('mendor_hero');
      }
    }
    return newly;
  }

  function recordRun(customRun = null) {
    let run = customRun;
    if (!run) {
      if (!S?.end) return null;
      // Ignore guided tutorials and spectators
      if (cfg?.lesson || coConfig?.lesson8) return null;
      if (typeof OnlineCoop !== 'undefined' && OnlineCoop.active && OnlineCoop.spectator) return null;
      const isOnline = typeof OnlineCoop !== 'undefined' && OnlineCoop.active;
      const mode = duoPlaying ? (isOnline ? 'online' : 'coop') : 'solo';
      const dedupKey = `${mode}|${duoPlaying ? coConfig?.id : cfg?.seed}|${S.sc}|${S.round}|${S.end.win ? 1 : 0}|${duoPlaying ? coHist.length : hist.length}`;
      if (dedupKey === lastRecordedKey) return null;
      lastRecordedKey = dedupKey;

      const heroesList = duoPlaying
        ? (coConfig?.seats || []).flatMap(s => s.ids || [])
        : (typeof heroSet === 'function' ? heroSet(cfg) : (cfg?.party || []));
      const deadCount = duoPlaying
        ? sum(S.players || [], pl => (pl.dead || []).length)
        : (S.dead || []).length;
      const maxThreat = duoPlaying
        ? Math.max(0, ...(S.players || []).map(pl => pl.threat || 0))
        : (S.threat || 0);
      const campaign = duoPlaying ? !!S.cfg?.camp : !!cfg?.camp;
      const easy = duoPlaying ? !!coConfig?.easy : !!cfg?.easy;
      const mendorAlive = !!(campaign && S.sc === 2 && (S.team || []).some(c => c.i === 131));

      run = {
        id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        ts: Date.now(),
        mode,
        campaign,
        easy,
        sc: S.sc || 0,
        win: !!S.end.win,
        round: S.round || 1,
        score: computeOfficialScore(),
        maxThreat,
        deadCount,
        mendorAlive,
        heroes: heroesList.slice(0, 12),
        playersCount: duoPlaying ? (S.players?.length || 2) : 1
      };
    }

    const prof = loadProfile();
    prof.games.unshift(run);
    if (prof.games.length > 150) prof.games.length = 150;
    const newly = evaluateAchievements(prof, run);
    saveProfile(prof);
    if (newly.length) showUnlockToast(newly);
    return { run, newly };
  }

  function summarize(prof) {
    const played = prof.games.length;
    const wins = prof.games.filter(g => g.win).length;
    const winRate = played ? Math.round((wins / played) * 100) : 0;
    const unlockedCount = Object.keys(prof.unlocked).length;
    const bestBySc = scenarios.map((_, sc) => {
      const scWins = prof.games.filter(g => g.win && g.sc === sc);
      if (!scWins.length) return null;
      return scWins.reduce((best, g) => (g.score < best.score ? g : best), scWins[0]);
    });
    const heroFreq = new Map();
    for (const g of prof.games) {
      for (const id of g.heroes || []) heroFreq.set(id, (heroFreq.get(id) || 0) + 1);
    }
    const topHeroes = [...heroFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { played, wins, winRate, unlockedCount, bestBySc, topHeroes };
  }

  function modeLabel(m, n) {
    if (m === 'online') return `Online ${n}P`;
    if (m === 'coop') return `Kooperatif ${n}P`;
    return 'Solo';
  }

  function open(tab = currentTab) {
    currentTab = tab;
    const prof = loadProfile();
    const st = summarize(prof);
    const tabsHtml = `<div class="hofTabs">
      <button type="button" data-act="hof-tab-overview" aria-pressed="${tab === 'overview'}">📊 Ringkasan & Rekor</button>
      <button type="button" data-act="hof-tab-ach" aria-pressed="${tab === 'ach'}">🏆 Pencapaian (${st.unlockedCount}/${ACHIEVEMENTS.length})</button>
      <button type="button" data-act="hof-tab-log" aria-pressed="${tab === 'log'}">📜 Riwayat (${st.played})</button>
    </div>`;

    let body = '';
    if (tab === 'overview') {
      const showMec102 = (typeof ExpansionPack !== 'undefined' && ExpansionPack.isEnabled('mec102')) || st.bestBySc[3] || st.bestBySc[4];
      const showMec108 = (typeof ExpansionPack !== 'undefined' && ExpansionPack.isEnabled('mec108')) || st.bestBySc.slice(5, 14).some(Boolean);
      const showMec109 = (typeof ExpansionPack !== 'undefined' && ExpansionPack.isEnabled('mec109')) || st.bestBySc.slice(14, 20).some(Boolean);
      const scList = [0, 1, 2, ...(showMec102 ? [3, 4] : []), ...(showMec108 ? [5, 6, 7, 8, 9, 10, 11, 12, 13] : []), ...(showMec109 ? [14, 15, 16, 17, 18, 19] : [])];
      const recCards = scList.map(sc => {
        const best = st.bestBySc[sc];
        const heroNames = best ? (best.heroes || []).slice(0, 3).map(id => C[id]?.name).filter(Boolean).join(' · ') : '';
        return `<article class="hofRecCard">
          <small>${sc >= 14 ? 'MEC109 · Saga ' + (sc - 13) : sc >= 5 ? 'MEC108 · Bab ' + (sc - 4) : sc >= 3 ? 'MEC102 · Skenario ' + (sc - 2) : 'Skenario ' + (sc + 1)}</small>
          <h4>${scenarios[sc]}</h4>
          ${best
            ? `<div class="hofScore">${best.score} <small style="font-size:12px;color:#9edbc0">poin FFG</small></div>
               <div class="hofMeta">${modeLabel(best.mode, best.playersCount)} · ${best.easy ? 'Mudah' : 'Standar'} · Ronde ${best.round}<br>${attr(heroNames)}</div>`
            : `<div class="hofMeta" style="margin-top:6px">Belum ada kemenangan tercatat.</div>`}
        </article>`;
      }).join('');
      const favHtml = st.topHeroes.length
        ? `<div class="onInfo" style="margin-top:4px"><b>Pahlawan Favorit:</b> ${st.topHeroes.map(([id, cnt]) => `${attr(C[id]?.name || '#' + id)} (${cnt}×)`).join(' · ')}</div>`
        : '';
      body = `
        <div class="hofSummary">
          <div class="hofStat"><b>${st.played}</b><small>Total Main</small></div>
          <div class="hofStat"><b>${st.wins}</b><small>Kemenangan</small></div>
          <div class="hofStat"><b>${st.winRate}%</b><small>Rasio Menang</small></div>
          <div class="hofStat"><b>${st.unlockedCount}/${ACHIEVEMENTS.length}</b><small>Pencapaian</small></div>
        </div>
        <h3 style="margin:4px 0 8px">Rekor Skor Terbaik Resmi FFG <small style="font-weight:400;font-size:12px">(makin rendah makin baik)</small></h3>
        <div class="hofRecords">${recCards}</div>
        ${favHtml}`;
    } else if (tab === 'ach') {
      body = `<div class="hofAchGrid">${ACHIEVEMENTS.map(a => {
        const ts = prof.unlocked[a.id];
        return `<article class="hofAch ${ts ? 'done' : ''}">
          <div class="hofBadge">${a.icon}</div>
          <div class="hofAchInfo">
            <b>${attr(a.title)}</b>
            <p>${attr(a.desc)}</p>
            ${ts ? `<small>✓ Terbuka · ${new Date(ts).toLocaleDateString('id-ID')}</small>` : ''}
          </div>
        </article>`;
      }).join('')}</div>`;
    } else {
      body = `<div class="hofLogList">${prof.games.length ? prof.games.slice(0, 40).map(g => {
        const hNames = (g.heroes || []).slice(0, 6).map(id => C[id]?.name).filter(Boolean).join(', ');
        return `<article class="hofRun ${g.win ? 'win' : 'loss'}">
          <div>
            <div class="hofRunTitle"><span class="hofPill ${g.win ? 'win' : 'loss'}">${g.win ? 'MENANG' : 'KALAH'}</span><span class="hofPill mode">${modeLabel(g.mode, g.playersCount)}</span>${scenarios[g.sc] || 'Skenario'}</div>
            <div class="hofRunSub">Ronde ${g.round} · ${g.easy ? 'Mudah' : 'Standar'}${g.campaign ? ' · Kampanye' : ''} · ${attr(hNames)}</div>
          </div>
          <div style="text-align:right"><b style="color:#ffe29a">${g.win ? g.score + ' poin' : 'Ancaman ' + g.maxThreat}</b><div class="hofRunSub">${new Date(g.ts).toLocaleDateString('id-ID')}</div></div>
        </article>`;
      }).join('') : '<p class="subtle">Belum ada pertandingan selesai yang tercatat. Selesaikan satu skenario Solo, Kooperatif, atau Online untuk mulai mengisi Hall of Fame!</p>'}</div>`;
    }

    const footer = `<div class="hofFoot">
      <div class="hofFootBtns">
        ${btn('hof-export', 'Ekspor Profil (.json)', 'choice')}
        <label class="hofImportLbl">Impor Profil (.json)<input id="hofImportFile" type="file" accept=".json,application/json"></label>
      </div>
      ${btn('close', 'Tutup', 'primary')}
    </div>`;
    popup('Hall of Fame & Pencapaian', tabsHtml + body + footer, 'setup8 hofModal');
  }

  function exportJson() {
    const prof = loadProfile();
    const jsonStr = JSON.stringify(prof, null, 2);
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([jsonStr], { type: 'application/json' }));
      a.download = 'lotr-lcg-hall-of-fame.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    } catch {}
    return jsonStr;
  }

  function importJson(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.games) || !parsed.unlocked || typeof parsed.unlocked !== 'object') {
      throw new Error('Format file profil Hall of Fame tidak valid.');
    }
    const cur = loadProfile();
    const seen = new Set(cur.games.map(g => g.id));
    for (const g of parsed.games) {
      if (g && g.id && !seen.has(g.id)) { cur.games.push(g); seen.add(g.id); }
    }
    cur.games.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (cur.games.length > 150) cur.games.length = 150;
    for (const [k, v] of Object.entries(parsed.unlocked)) {
      if (!cur.unlocked[k] || v < cur.unlocked[k]) cur.unlocked[k] = v;
    }
    saveProfile(cur);
    return cur;
  }

  function handleAction(a) {
    if (a === 'hof-open') { open('overview'); return true; }
    if (a === 'hof-tab-overview') { open('overview'); return true; }
    if (a === 'hof-tab-ach') { open('ach'); return true; }
    if (a === 'hof-tab-log') { open('log'); return true; }
    if (a === 'hof-export') { exportJson(); return true; }
    return false;
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('change', ev => {
      if (ev.target?.id !== 'hofImportFile') return;
      const file = ev.target.files?.[0];
      if (!file) return;
      file.text().then(txt => {
        importJson(txt);
        open(currentTab);
      }).catch(err => {
        popup('Gagal Impor Profil', '<p>' + attr(err.message) + '</p>' + btn('hof-open', 'Kembali', 'primary'));
      });
    });
  }

  function stats() {
    const prof = loadProfile();
    return {
      totalGames: prof.games.length,
      wins: prof.games.filter(g => g.win).length,
      unlocked: Object.keys(prof.unlocked).length,
      totalAchievements: ACHIEVEMENTS.length
    };
  }

  return {
    ACHIEVEMENTS,
    open,
    recordRun,
    loadProfile,
    exportJson,
    importJson,
    handleAction,
    stats
  };
})();
if (typeof window !== 'undefined') window.HallOfFame = HallOfFame;

// Hook cleanly into Title Screen, Hub Menu, Solo paint(), and Co-op showDuo()
{
  const baseMain8 = main8;
  main8 = function () {
    baseMain8();
    const splash = app.querySelector?.('.splash8');
    if (splash && !splash.querySelector('[data-act="hof-open"]')) {
      const st = HallOfFame.stats();
      const label = ` Hall of Fame · ${st.unlocked}/${st.totalAchievements}`;
      splash.insertAdjacentHTML('beforeend', btn('hof-open', icon('trophy8') + label, 'practice8 hofTitleBtn'));
    }
  };

  const baseHubControls = hubControls;
  hubControls = function () {
    return btn('hof-open', icon('trophy8') + ' Hall of Fame & Pencapaian', 'choice') + baseHubControls();
  };

  const basePaint = paint;
  paint = function (animate = true) {
    basePaint(animate);
    if (S?.end && !duoPlaying) HallOfFame.recordRun();
  };

  const baseShowDuo = showDuo;
  showDuo = function () {
    baseShowDuo();
    if (S?.end && duoPlaying) HallOfFame.recordRun();
  };

  const baseAction = action;
  action = function (a) {
    if (typeof a === 'string' && a.startsWith('hof-')) {
      if (HallOfFame.handleAction(a)) return;
    }
    return baseAction(a);
  };
}
