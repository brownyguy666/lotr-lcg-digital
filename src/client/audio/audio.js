// Offline Hybrid Audio Engine (Streaming Blob BGM/Ambience Crossfader + Polyphonic Web Audio SFX)
// Pure presentation layer: reads S and prefs without mutating game state or PRNG seed.
const AudioEngine = (() => {
  const bank = (typeof window !== 'undefined' && window.__AUDIO_BANK) || {};
  const urls = (typeof window !== 'undefined' && window.__AUDIO_URLS) || {};
  const totalCount = new Set([...Object.keys(bank), ...Object.keys(urls)]).size;
  const hasTrack = k => !!(bank[k] || urls[k]);
  const hasBank = totalCount > 0;
  const blobUrls = new Map();
  const decodedSfx = new Map();
  const decodingSfx = new Map();
  const activePlayers = { music: null, ambience: null };
  const fadeState = { music: [], ambience: [] };
  let unlocked = false;
  let currentMusicKey = null;
  let currentAmbKey = null;
  let duckUntil = 0;
  let lastHoverAt = 0;
  let prevThreat = null;
  let prevResTotal = null;
  let fadeRaf = 0;

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function getBlobUrl(key) {
    if (urls[key]) return urls[key];
    if (!bank[key]) return null;
    if (blobUrls.has(key)) return blobUrls.get(key);
    try {
      const url = URL.createObjectURL(new Blob([b64ToBytes(bank[key])], { type: 'audio/mpeg' }));
      blobUrls.set(key, url);
      return url;
    } catch {
      return null;
    }
  }

  function masterVol() {
    if (!sound || !prefs.volume || (typeof document !== 'undefined' && document.hidden)) return 0;
    return Math.max(0, Math.min(1, prefs.volume / 100));
  }

  function ensureContext() {
    if (typeof AudioContext === 'undefined') return null;
    try {
      audioCtx ??= new AudioContext();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function loadSfxBuffer(key) {
    if (!hasTrack(key)) return Promise.resolve(null);
    if (decodedSfx.has(key)) return Promise.resolve(decodedSfx.get(key));
    if (decodingSfx.has(key)) return decodingSfx.get(key);
    const ac = ensureContext();
    if (!ac) return Promise.resolve(null);
    const rawPromise = urls[key]
      ? fetch(urls[key]).then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.arrayBuffer(); })
      : Promise.resolve(b64ToBytes(bank[key]).buffer.slice(0));
    const p = rawPromise
      .then(ab => ac.decodeAudioData(ab))
      .then(buf => { decodedSfx.set(key, buf); decodingSfx.delete(key); return buf; })
      .catch(() => { decodingSfx.delete(key); return null; });
    decodingSfx.set(key, p);
    return p;
  }

  function playSfx(key, gainScale = 1, delaySec = 0) {
    if (!hasBank || !hasTrack(key) || !prefs.sfx) return false;
    const mv = masterVol();
    if (mv <= 0) return false;
    const ac = ensureContext();
    if (!ac) return false;

    const trigger = buf => {
      if (!buf || !prefs.sfx || masterVol() <= 0) return;
      try {
        const src = ac.createBufferSource();
        const g = ac.createGain();
        src.buffer = buf;
        g.gain.value = Math.min(1, mv * 0.72 * gainScale);
        src.connect(g);
        g.connect(ac.destination);
        src.start(ac.currentTime + Math.max(0, delaySec));
      } catch {}
    };

    const cached = decodedSfx.get(key);
    if (cached) {
      trigger(cached);
    } else {
      loadSfxBuffer(key).then(trigger);
    }
    return true;
  }

  function duckMusic(ms = 2600) {
    duckUntil = Math.max(duckUntil, (typeof performance !== 'undefined' ? performance.now() : Date.now()) + ms);
    scheduleFade();
  }

  function targetGain(channel) {
    const mv = masterVol();
    if (mv <= 0) return 0;
    if (channel === 'music') {
      if (!prefs.music) return 0;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const duck = now < duckUntil ? 0.25 : 1;
      return mv * 0.34 * duck;
    }
    if (!prefs.ambience) return 0;
    return mv * 0.24;
  }

  function scheduleFade() {
    if (fadeRaf || typeof requestAnimationFrame !== 'function') return;
    fadeRaf = requestAnimationFrame(stepFade);
  }

  function stepFade() {
    fadeRaf = 0;
    let more = false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < duckUntil) more = true;

    for (const ch of ['music', 'ambience']) {
      const cur = activePlayers[ch];
      const goal = targetGain(ch);
      if (cur) {
        const diff = goal - cur.el.volume;
        if (Math.abs(diff) > 0.008) {
          cur.el.volume = Math.max(0, Math.min(1, cur.el.volume + diff * 0.08));
          more = true;
        } else {
          cur.el.volume = goal;
          if (goal === 0 && !cur.el.paused) { try { cur.el.pause(); } catch {} }
        }
        if (goal > 0 && cur.el.paused && unlocked) {
          cur.el.play().catch(() => {});
        }
      }
      const list = fadeState[ch];
      for (let i = list.length - 1; i >= 0; i--) {
        const old = list[i];
        old.el.volume = Math.max(0, old.el.volume - 0.025);
        if (old.el.volume <= 0.005) {
          try { old.el.pause(); old.el.currentTime = 0; } catch {}
          list.splice(i, 1);
        } else {
          more = true;
        }
      }
    }
    if (more) scheduleFade();
  }

  function switchLoop(channel, key) {
    if (!hasBank || typeof Audio === 'undefined') return;
    const curKey = channel === 'music' ? currentMusicKey : currentAmbKey;
    if (curKey === key) {
      scheduleFade();
      return;
    }
    if (channel === 'music') currentMusicKey = key;
    else currentAmbKey = key;

    const prev = activePlayers[channel];
    if (prev) {
      fadeState[channel].push(prev);
      activePlayers[channel] = null;
    }
    if (!key || !hasTrack(key)) {
      scheduleFade();
      return;
    }
    const url = getBlobUrl(key);
    if (!url) return;
    const el = new Audio(url);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    activePlayers[channel] = { key, el };
    if (unlocked && targetGain(channel) > 0) {
      el.play().catch(() => {});
    }
    scheduleFade();
  }

  function desiredTracks() {
    if (!S || inHub || (selecting && !duoPlaying)) {
      const sc = !inHub && selecting ? ((lobby ? lobby.sc : buildState?.sc ?? -1)) : -1;
      const amb = (sc === 0 || sc === 3) ? 'amb_mirkwood' : sc === 1 ? 'amb_anduin' : (sc === 2 || sc === 4) ? 'amb_dol_guldur' : null;
      return { music: 'title_theme', ambience: amb };
    }
    const sc = S.sc || 0;
    const amb = sc === 1 ? 'amb_anduin' : (sc === 2 || sc === 4) ? 'amb_dol_guldur' : 'amb_mirkwood';
    if (S.phase === 5 && S.fight?.length > 0 && hasTrack('combat_bgm') && !S.end) {
      return { music: 'combat_bgm', ambience: amb };
    }
    const bgm = sc === 1 ? 'anduin_bgm' : (sc === 2 || sc === 4) ? 'dol_guldur_bgm' : 'mirkwood_bgm';
    return { music: bgm, ambience: amb };
  }

  function syncAmbienceAndMusic() {
    if (!hasBank) return;
    const { music, ambience } = desiredTracks();
    switchLoop('music', music);
    switchLoop('ambience', ambience);
    scheduleFade();
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    ensureContext();
    syncAmbienceAndMusic();
    // Pre-decode most frequent UI/card SFX quietly
    for (const k of ['ui_click', 'card_draw', 'card_play', 'coin_resource', 'card_hover']) {
      if (hasTrack(k)) loadSfxBuffer(k);
    }
  }

  function stopAll() {
    for (const ch of ['music', 'ambience']) {
      if (activePlayers[ch]) {
        try { activePlayers[ch].el.pause(); } catch {}
      }
      for (const old of fadeState[ch]) {
        try { old.el.pause(); } catch {}
      }
      fadeState[ch] = [];
    }
  }

  function playSceneEvent(e) {
    if (!hasBank || !e) return false;
    switch (e.kind) {
      case 'strike': {
        playSfx(e.bow ? 'attack_ranged' : 'attack_melee', 1.0, 0);
        if (e.armor > 0) playSfx('defend_shield', 0.65, 0.22);
        if (e.amount > 0) playSfx('damage_hit', 0.95, 0.30);
        if (e.card?.hp != null && e.amount >= e.card.hp) playSfx('enemy_defeated', 1.0, 0.44);
        return true;
      }
      case 'defend': {
        playSfx(e.bow ? 'attack_ranged' : 'attack_melee', 0.85, 0);
        if (e.guards?.length || e.armor > 0) playSfx('defend_shield', 1.0, 0.22);
        if (e.amount > 0) playSfx('damage_hit', 0.95, 0.34);
        return true;
      }
      case 'guard': return playSfx('defend_shield', 0.95);
      case 'hurt': return playSfx('damage_hit', 0.95);
      case 'heal': return playSfx('heal_magic', 0.95);
      case 'travel': return playSfx('travel_location', 0.95);
      case 'explore': return playSfx('explore_location', 0.95);
      case 'quest':
      case 'progress': return playSfx('quest_advance', 0.95);
      case 'refresh': return playSfx('round_refresh', 0.9);
      case 'shadow': return playSfx('shadow_reveal', 0.95);
      case 'engage': return playSfx('enemy_engage', 0.95);
      case 'reveal': return playSfx('reveal_encounter', 0.95);
      case 'draw': return playSfx('card_draw', 0.85);
      case 'play': return playSfx(e.card?.type === 'Event' ? 'event_ability' : 'card_play', 0.9);
      case 'ability': return playSfx('event_ability', 0.9);
      case 'win': duckMusic(3600); return playSfx('victory_fanfare', 1.0);
      case 'loss': duckMusic(3200); return playSfx('defeat_horn', 1.0);
      default: return playSfx('card_play', 0.75);
    }
  }

  function playHover() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastHoverAt < 95) return;
    lastHoverAt = now;
    playSfx('card_hover', 0.42);
  }

  function checkBoardAudioDiffs() {
    if (!hasBank || !S || inHub || (selecting && !duoPlaying)) {
      prevThreat = null;
      prevResTotal = null;
      return;
    }
    // Threat dial uptick sound
    const thr = duoPlaying ? (S.players?.[seenBy ?? S.first]?.threat ?? 0) : S.threat;
    if (prevThreat !== null && thr > prevThreat) {
      playSfx('threat_up', 0.85);
    }
    prevThreat = thr;

    // Resource coin clink when hero resources change
    const resNow = duoPlaying
      ? (S.players?.[seenBy ?? S.first] ? sum(coop.mine(seenBy ?? S.first), h => h.r || 0) : 0)
      : sum(S.team || [], h => h.r || 0);
    if (prevResTotal !== null && resNow !== prevResTotal) {
      playSfx('coin_resource', 0.75);
    }
    prevResTotal = resNow;

    // Solo S.fx extra card/event cues
    if (!duoPlaying && Array.isArray(S.fx)) {
      for (const f of S.fx) {
        if (f.kind === 'draw') playSfx('card_draw', 0.75);
        else if (f.kind === 'play') playSfx(f.c?.type === 'Event' ? 'event_ability' : 'card_play', 0.85);
      }
    }
  }

  function stats() {
    return {
      loaded: totalCount,
      mode: Object.keys(urls).length ? 'web-stream' : 'inline-b64',
      unlocked,
      music: currentMusicKey,
      ambience: currentAmbKey,
      musicOn: !!prefs.music,
      ambienceOn: !!prefs.ambience,
      sfxOn: !!prefs.sfx,
      decodedSfx: decodedSfx.size
    };
  }

  return { hasBank, playSfx, playSceneEvent, playHover, syncAmbienceAndMusic, checkBoardAudioDiffs, unlock, stopAll, stats };
})();
if (typeof window !== 'undefined') window.AudioEngine = AudioEngine;

// Wire AudioEngine cleanly into existing UI, Settings, Scenes, and 3D hover without altering game logic
{
  defaults8.music = true;
  defaults8.ambience = true;
  const savedOpt = read8('lotr08-options');
  if (savedOpt?.ambience === undefined) {
    prefs.ambience = true;
    prefs.music = true;
  }

  // Replace synth music8 with real orchestral BGM + scenario Ambience crossfader when MP3 bank exists
  const baseMusic8 = music8;
  music8 = function () {
    if (AudioEngine.hasBank) {
      clearInterval(musicTimer); musicTimer = null;
      if (musicBus) { try { musicBus.disconnect(); } catch {} musicBus = null; }
      AudioEngine.syncAmbienceAndMusic();
      return;
    }
    return baseMusic8();
  };

  // Replace synth scoreScene with real polyphonic MP3 foley (falling back to synth if bank absent)
  const baseScoreScene = scoreScene;
  scoreScene = function (e) {
    if (!sound || !prefs.sfx || !prefs.volume || document.hidden) return;
    if (AudioEngine.hasBank && AudioEngine.playSceneEvent(e)) return;
    return baseScoreScene(e);
  };

  // Replace generic UI ding() with tactile wooden/brass ui_click, handoff_open, and ui_save SFX
  const baseDing = ding;
  ding = function (freq = 400, vol = 0.05, decay = 0.25, type = 'sine') {
    if (!sound || !prefs.volume) return;
    if (AudioEngine.hasBank) {
      if (freq === 523) { AudioEngine.playSfx('handoff_open', 0.85); return; }
      if (freq === 610) { AudioEngine.playSfx('ui_save', 0.85); return; }
      AudioEngine.playSfx('ui_click', 0.65);
      return;
    }
    return baseDing(freq, vol, decay, type);
  };

  // Hook lifecycle transitions so BGM & Ambience crossfade automatically across Title, Scenarios & Combat
  const hookSync = fn => function (...args) {
    const res = fn.apply(this, args);
    AudioEngine.syncAmbienceAndMusic();
    return res;
  };
  const basePaintA = paint;
  paint = function (animate = true) {
    const r = basePaintA(animate);
    AudioEngine.checkBoardAudioDiffs();
    AudioEngine.syncAmbienceAndMusic();
    return r;
  };
  const baseShowDuoA = showDuo;
  showDuo = function () {
    const r = baseShowDuoA();
    AudioEngine.checkBoardAudioDiffs();
    AudioEngine.syncAmbienceAndMusic();
    return r;
  };
  lockDuo = hookSync(lockDuo);
  main8 = hookSync(main8);
  showSetup = hookSync(showSetup);
  renderLobby = hookSync(renderLobby);
  showRest = hookSync(showRest);

  // Add Ambience toggle in Settings modal (DOM-stub safe)
  const baseSettingsA = settings8;
  settings8 = function () {
    baseSettingsA();
    if (typeof modal.innerHTML === 'string') {
      const target = 'data-act="v8-set-music"';
      const idx = modal.innerHTML.indexOf(target);
      if (idx !== -1) {
        const endBtn = modal.innerHTML.indexOf('</button>', idx);
        if (endBtn !== -1) {
          const ambBtn = `<button class="toggle8" data-act="v8-set-ambience" aria-pressed="${!!prefs.ambience}"><span>Ambience lingkungan<small>Suara hutan Mirkwood, aliran sungai Anduin, dan api obor Dol Guldur</small></span><i></i></button>`;
          modal.innerHTML = modal.innerHTML.slice(0, endBtn + 9) + ambBtn + modal.innerHTML.slice(endBtn + 9);
        }
      }
    }
  };

  // Save/Snapshot confirmation sound + Clean stop on Leave
  const baseActionA = action;
  action = function (a) {
    if (a === 'v8-snapshot' || a === 'jr-save') AudioEngine.playSfx('ui_save', 0.85);
    if (a === 'v8-leave') AudioEngine.stopAll();
    return baseActionA(a);
  };

  // Unlock browser audio on first user gesture + subtle hover sound on cards
  if (typeof document !== 'undefined' && document.addEventListener) {
    for (const ev of ['pointerdown', 'keydown', 'click']) {
      document.addEventListener(ev, () => AudioEngine.unlock(), { capture: true, passive: true });
    }
    document.addEventListener('input', ev => {
      if (ev.target?.id === 'volume8') AudioEngine.syncAmbienceAndMusic();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) AudioEngine.stopAll();
      else AudioEngine.syncAmbienceAndMusic();
    });
    let lastCardHover = null;
    document.addEventListener('pointerover', ev => {
      if (ev.pointerType === 'touch') return;
      const card = ev.target?.closest?.('.card[data-u]');
      if (card && card !== lastCardHover) {
        lastCardHover = card;
        AudioEngine.playHover();
      } else if (!card) {
        lastCardHover = null;
      }
    });
    // Also trigger soft hover SFX when 3D canvas enters hovering3d state
    const worldEl = document.querySelector?.('#world');
    if (worldEl && typeof MutationObserver !== 'undefined') {
      let wasHover = false;
      new MutationObserver(() => {
        const nowHov = worldEl.classList.contains('hovering3d');
        if (nowHov && !wasHover) AudioEngine.playHover();
        wasHover = nowHov;
      }).observe(worldEl, { attributes: true, attributeFilter: ['class'] });
    }
  }
}
