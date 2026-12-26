// Online Real-Time Cooperative Multiplayer (2–4 Players via Room Code over /api/room)
// Preserves 100% deterministic engine & local Pass-and-Play compatibility.
paths.globe8 = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z';

const OnlineCoop = (() => {
  const SESSION_KEY = 'lotr-online-session-v1';
  const NAME_KEY = 'lotr-online-name-v1';
  const QUICK_PINGS = [
    ['🛡 Siap Sentinel!', 'Siap membela dengan Sentinel!'],
    ['🏹 Siap Ranged!', 'Siap bantu serang dengan Ranged!'],
    ['⭐ Maju Misi!', 'Yuk dorong kemajuan misi!'],
    ['👍 Siap!', 'Siap, lanjutkan!']
  ];

  const DEFAULT_TITLE = 'The Lord of the Rings · Solo & Kooperatif 1.0';
  let active = false;
  let code = '';
  let seat = 0;
  let token = '';
  let myName = '';
  let room = null;
  let pollTimer = null;
  let inFlight = false;
  let lastTurnMine = false;
  let lastChatTs = 0;
  let toastEl = null;
  let toastTimer = null;
  let initialUrlHandled = false;

  const canUseOnline = () => typeof location !== 'undefined' && /^https?:$/i.test(location.protocol);
  const savedName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
  const storeName = n => { try { localStorage.setItem(NAME_KEY, n); } catch {} };

  function saveSession() {
    try {
      if (active && code && token) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, seat, token, name: myName }));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {}
  }

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
  }

  function showToast(msg, ms = 2600) {
    if (typeof document === 'undefined' || !document.body?.append) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'onToast';
      toastEl.setAttribute('role', 'status');
      document.body.append(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.style.opacity = '0'; }, ms);
  }

  async function apiGet(params) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch('/api/room?' + qs, { cache: 'no-store' });
    const data = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
    if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal terhubung ke room (HTTP ' + res.status + ').');
    return data;
  }

  async function apiPost(payload) {
    const res = await fetch('/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
    if (!res.ok || !data.ok) throw new Error(data.error || 'Permintaan ditolak (HTTP ' + res.status + ').');
    return data;
  }

  function seatDisplayName(p) {
    const pl = room?.players?.[p];
    if (pl?.joined && pl.name) return `P${p + 1} · ${pl.name}`;
    return `Pemain ${p + 1}`;
  }

  function inviteUrl() {
    try {
      const u = new URL(location.href);
      u.search = '?room=' + encodeURIComponent(code);
      u.hash = '';
      return u.toString();
    } catch {
      return 'https://lotr.alkhoirifamily.my.id/?room=' + code;
    }
  }

  function stopPolling() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  function schedulePoll() {
    stopPolling();
    if (!active || !code) return;
    const delayMs = (typeof document !== 'undefined' && document.hidden) ? 4500 : 900;
    pollTimer = setTimeout(pollOnce, delayMs);
  }

  async function pollOnce() {
    if (!active || !code) return;
    try {
      const data = await apiGet({ code, v: room?.ver || 0, seat, token });
      if (!active) return;
      if (data.unchanged) {
        if (Array.isArray(data.online) && room?.players) {
          let changed = false;
          data.online.forEach((on, i) => {
            if (room.players[i] && room.players[i].online !== on) { room.players[i].online = on; changed = true; }
          });
          if (changed) refreshPresenceBadges();
        }
      } else if (data.room) {
        applyRoomUpdate(data.room);
      }
    } catch (err) {
      // Silent retry on transient network hiccup
      console.warn('Online poll:', err.message);
    } finally {
      schedulePoll();
    }
  }

  function refreshPresenceBadges() {
    if (typeof document === 'undefined' || !room) return;
    room.players.forEach((pl, i) => {
      for (const dot of document.querySelectorAll(`[data-ondot="${i}"]`)) {
        dot.classList.toggle('live', !!pl.online);
      }
    });
  }

  function checkNewChatToast(nextRoom) {
    const list = nextRoom.chat || [];
    const latest = list[list.length - 1];
    if (!latest || latest.ts <= lastChatTs) return;
    const prevTs = lastChatTs;
    lastChatTs = latest.ts;
    if (prevTs > 0 && latest.seat !== seat) {
      showToast(`${latest.name}: ${latest.text}`, 3200);
      if (!latest.sys) ding(523, 0.04, 0.25);
    }
  }

  function applyRoomUpdate(nextRoom) {
    if (!nextRoom) return;
    // Never downgrade local state from an out-of-order older poll response
    if (room && nextRoom.code === room.code) {
      const samePlay = room.status === 'playing' && nextRoom.status === 'playing' && room.config?.id === nextRoom.config?.id;
      if (samePlay && (nextRoom.hist?.length || 0) < Math.max(room.hist?.length || 0, coHist.length)) return;
      if (samePlay && (nextRoom.hist?.length || 0) === (room.hist?.length || 0) && (nextRoom.ver || 0) < (room.ver || 0)) return;
    }
    const prevRoom = room;
    room = nextRoom;
    checkNewChatToast(nextRoom);

    if (nextRoom.status === 'lobby') {
      // Transitioned back to lobby (e.g. Host started Campaign next chapter prep) or updated lobby
      inHub = false;
      document.body.classList.remove('title8');
      const shouldRender = !selecting || duoPlaying || !prevRoom || prevRoom.status !== 'lobby' || !modal.open;
      if (nextRoom.lobby) {
        const keepFocus = (!duoPlaying && lobby) ? lobby.focus : seat;
        lobby = structuredClone(nextRoom.lobby);
        lobby.focus = Math.min(Math.max(0, keepFocus), lobby.seats.length - 1);
      }
      if (duoPlaying) {
        duoPlaying = false;
        seenBy = null;
        document.body.classList.remove('dplaying');
      }
      if (shouldRender && !ed) {
        renderLobby();
      }
      return;
    }

    if (nextRoom.status === 'playing' && nextRoom.config) {
      inHub = false;
      document.body.classList.remove('title8');
      const sameMatch = duoPlaying && coConfig && coConfig.id === nextRoom.config.id && coConfig.seed === nextRoom.config.seed && coConfig.sc === nextRoom.config.sc;
      if (!sameMatch) {
        lastTurnMine = false;
        startDuo(structuredClone(nextRoom.config), [...(nextRoom.hist || [])]);
        seenBy = seat;
        showDuo();
        return;
      }

      // Replay any new remote steps cleanly through resolveWithScenes so 3D VFX & SFX trigger live!
      const remoteHist = nextRoom.hist || [];
      if (remoteHist.length > coHist.length) {
        const delta = remoteHist.slice(coHist.length);
        for (const act of delta) {
          resolveWithScenes(() => {
            coHist.push(act);
            P = coIt.next(act).value;
          });
        }
        seenBy = seat;
        duoSave();
        showDuo();
        if (!S.end && P?.p === seat && !lastTurnMine) {
          ding(659, 0.07, 0.35);
          try { navigator.vibrate?.([40, 50, 60]); } catch {}
          if (typeof Stage3D !== 'undefined' && Stage3D.setHudFolded) Stage3D.setHudFolded(false);
          showToast('⚡ Giliranmu sekarang!', 2200);
        }
        lastTurnMine = !S.end && P?.p === seat;
        if (typeof document !== 'undefined') {
          document.title = lastTurnMine ? '⚡ Giliranmu! · LOTR LCG' : DEFAULT_TITLE;
        }
      } else {
        // Chat or presence update while on the table -> update chat log without resetting inputs
        updateLiveChatBox();
        refreshPresenceBadges();
      }
    }
  }

  function updateLiveChatBox() {
    const box = typeof document !== 'undefined' ? document.querySelector('.onChatLog') : null;
    if (!box || !room) return;
    box.innerHTML = renderChatRows();
    box.scrollTop = box.scrollHeight;
  }

  function renderChatRows() {
    const rows = (room?.chat || []).slice(-10);
    if (!rows.length) return '<div class="onChatRow sys">Kirim sinyal taktis ke rekan timmu.</div>';
    return rows.map(m => `<div class="onChatRow ${m.sys ? 'sys' : ''}"><b>${attr(m.name)}:</b> ${attr(m.text)}</div>`).join('');
  }

  function renderChatWidget() {
    return `<div class="onChatBox">
      <div class="onChatLog">${renderChatRows()}</div>
      <div class="onQuickRow">${QUICK_PINGS.map(([lbl], idx) => `<button type="button" data-act="on-quick-${idx}">${lbl}</button>`).join('')}</div>
      <form class="onChatForm" data-on-chat="1"><input type="text" maxlength="110" placeholder="Pesan singkat ke tim..." autocomplete="off"><button type="submit" class="quiet">Kirim</button></form>
    </div>`;
  }

  function openOnlineModal(prefillCode = '', errMsg = '') {
    if (!canUseOnline()) {
      popup('Kooperatif Online', `<div class="onInfo">Mode Kooperatif Online memerlukan koneksi web agar pemain dari HP/laptop berbeda bisa saling terhubung.</div>
        <p>Buka versi web di <b><a href="https://lotr.alkhoirifamily.my.id" target="_blank" rel="noopener">lotr.alkhoirifamily.my.id</a></b> untuk membuat atau bergabung ke Room Online. Mode Kooperatif bergantian di 1 perangkat tetap bisa dimainkan offline di file ini.</p>
        ${btn('v8-single', 'Main Kooperatif 1 Perangkat', 'primary') + btn('close', 'Kembali', 'choice')}`, 'setup8');
      return;
    }
    const existing = readSession();
    const defName = attr(savedName() || '');
    const defCode = attr(prefillCode || '');
    popup('Kooperatif Online · 2–4 Pemain', `
      ${errMsg ? `<div class="onErr">${attr(errMsg)}</div>` : ''}
      ${existing && !prefillCode ? `<div class="onInfo">Sesi terakhir ditemukan: Room <b>${attr(existing.code)}</b> (Kursi P${existing.seat + 1}). ${btn('on-rejoin', 'Sambung ulang', 'dbGold')}</div>` : ''}
      <div class="onModalGrid">
        <section class="onCard">
          <h3>Buat Room Baru</h3>
          <p>Jadi Host (P1), atur skenario & jumlah pemain (2–4), lalu bagikan Kode Room atau link undangan.</p>
          <div class="onField"><label for="onHostName">Namamu</label><input id="onHostName" type="text" maxlength="22" placeholder="Mis. Aragorn / Budi" value="${defName}"></div>
          <div class="onField"><label for="onHostCount">Jumlah pemain</label>
            <select id="onHostCount"><option value="2">2 Pemain</option><option value="3">3 Pemain</option><option value="4">4 Pemain</option></select>
          </div>
          ${btn('on-create', icon('globe8') + ' Buat Room Online', 'primary')}
        </section>
        <section class="onCard">
          <h3>Gabung Room Teman</h3>
          <p>Masukkan 6 huruf Kode Room dari Host. Tangan kartumu tetap rahasia hanya di layarmu.</p>
          <div class="onField"><label for="onJoinName">Namamu</label><input id="onJoinName" type="text" maxlength="22" placeholder="Mis. Legolas / Sari" value="${defName}"></div>
          <div class="onField"><label for="onJoinCode">Kode Room</label><input id="onJoinCode" class="onCodeInput" type="text" maxlength="8" placeholder="K7M4XP" value="${defCode}"></div>
          ${btn('on-join', icon('next') + ' Gabung Room', 'dbGold')}
        </section>
      </div>
      ${btn('v8-play', 'Kembali', 'textAction')}
    `, 'setup8');
  }

  async function createRoom(hostName, count, customLobby = null) {
    const cleanHost = (hostName || '').trim() || 'Pemain 1';
    storeName(cleanHost);
    let initLobby = customLobby;
    if (!initLobby) {
      clear8();
      duoHome(false);
      resizeParty(Math.max(2, Math.min(4, Number(count) || 2)));
      initLobby = structuredClone(lobby);
    }
    try {
      const res = await apiPost({ op: 'create', name: cleanHost, lobby: initLobby });
      active = true;
      code = res.code;
      seat = res.seat;
      token = res.token;
      myName = cleanHost;
      room = res.room;
      lastChatTs = (room.chat || []).at(-1)?.ts || 0;
      saveSession();
      modal.close();
      lobby = structuredClone(room.lobby);
      lobby.focus = 0;
      renderLobby();
      schedulePoll();
      showToast('Room ' + code + ' siap! Bagikan kode ke temanmu.');
    } catch (err) {
      openOnlineModal('', err.message);
    }
  }

  async function joinRoom(joinCode, joinName, savedToken = '') {
    const cleanJoinCode = String(joinCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const cleanJoinName = (joinName || '').trim() || 'Petualang';
    if (cleanJoinCode.length < 4) return openOnlineModal(cleanJoinCode, 'Masukkan 6 karakter Kode Room yang valid.');
    storeName(cleanJoinName);
    try {
      const res = await apiPost({ op: 'join', code: cleanJoinCode, name: cleanJoinName, token: savedToken || undefined });
      active = true;
      code = res.code;
      seat = res.seat;
      token = res.token;
      myName = cleanJoinName;
      room = res.room;
      lastChatTs = (room.chat || []).at(-1)?.ts || 0;
      saveSession();
      modal.close();
      clear8();
      applyRoomUpdate(room);
      schedulePoll();
      showToast(`Terhubung ke Room ${code} sebagai Pemain ${seat + 1}!`);
    } catch (err) {
      openOnlineModal(cleanJoinCode, err.message);
    }
  }

  async function pushLobby() {
    if (!active || !code || !lobby || room?.status !== 'lobby') return;
    try {
      const res = await apiPost({ op: 'update_lobby', code, token, lobby });
      if (res.room) room = res.room;
    } catch (err) {
      showToast('Gagal sinkron lobby: ' + err.message);
    }
  }

  async function hostStartMatch(config) {
    if (!active || seat !== 0 || inFlight) return;
    inFlight = true;
    try {
      const res = await apiPost({ op: 'start', code, token, config });
      if (res.room) applyRoomUpdate(res.room);
    } catch (err) {
      showToast('Gagal mulai: ' + err.message);
    } finally {
      inFlight = false;
    }
  }

  async function submitMove(act) {
    if (!active || !duoPlaying || inFlight || !P || P.p !== seat) return;
    inFlight = true;
    stopPolling();
    document.querySelector('.coRight')?.classList.add('onBusy');
    try {
      const step = coHist.length;
      const res = await apiPost({ op: 'move', code, token, seat, step, act, knownHist: [...coHist] });
      if (res.room) applyRoomUpdate(res.room);
      if (res.stale && (res.room?.hist?.length || 0) <= step) {
        showToast('Menyinkronkan langkah, silakan coba lagi...');
      }
    } catch (err) {
      showToast('Gagal kirim langkah: ' + err.message);
    } finally {
      inFlight = false;
      document.querySelector('.coRight')?.classList.remove('onBusy');
      schedulePoll();
    }
  }

  async function sendChat(text) {
    if (!active || !code || !text?.trim()) return;
    try {
      const res = await apiPost({ op: 'chat', code, token, seat, text: text.trim() });
      if (res.room) {
        room = res.room;
        lastChatTs = (room.chat || []).at(-1)?.ts || lastChatTs;
        updateLiveChatBox();
      }
    } catch (err) {
      showToast('Pesan gagal dikirim.');
    }
  }

  async function hostRematch(payload) {
    if (!active || seat !== 0 || inFlight) return;
    inFlight = true;
    try {
      const res = await apiPost({ op: 'rematch', code, token, ...payload });
      if (res.room) applyRoomUpdate(res.room);
    } catch (err) {
      showToast('Gagal sinkron: ' + err.message);
    } finally {
      inFlight = false;
    }
  }

  async function leaveRoom(goHome = true) {
    stopPolling();
    const prevCode = code, prevToken = token;
    active = false; code = ''; seat = 0; token = ''; room = null; inFlight = false; lastTurnMine = false;
    if (typeof document !== 'undefined') document.title = DEFAULT_TITLE;
    saveSession();
    if (prevCode && prevToken && canUseOnline()) {
      apiPost({ op: 'leave', code: prevCode, token: prevToken }).catch(() => {});
    }
    if (goHome) main8();
  }

  function copyText(text, label) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(label + ' tersalin!')).catch(() => showToast(text));
    } else {
      showToast(text);
    }
  }

  function renderOnlineLobbyBanner() {
    if (!active || !room) return '';
    const joinedCount = room.players.filter(p => p.joined).length;
    const isHost = seat === 0;
    const chips = room.players.map((pl, idx) => `
      <span class="onSeatChip ${idx === seat ? 'me' : ''} ${pl.joined ? '' : 'empty'}">
        <i class="onDot ${pl.online ? 'live' : ''}" data-ondot="${idx}"></i>
        P${idx + 1} · ${pl.joined ? attr(pl.name) : 'Menunggu...'}${pl.isHost ? ' 👑' : ''}
      </span>`).join('');
    return `<section class="onBanner" aria-label="Room Kooperatif Online">
      <div class="onCodeBox">
        <div class="onCodeLabel"><small>Room Online Aktif · ${joinedCount}/${room.count} Pemain</small><b>${isHost ? 'Kamu Host (P1) · Atur skenario & mulai' : `Kamu Pemain ${seat + 1} · Pilih pahlawan & dekmu`}</b></div>
        <span class="onCodePill" title="Kode Room">${attr(code)}</span>
      </div>
      <div class="onSeats">${chips}</div>
      <div class="onActions">
        ${btn('on-copy-code', 'Salin Kode', 'dbGold')}
        ${btn('on-copy-link', 'Salin Link', 'choice')}
        ${btn('on-leave', 'Keluar Room', 'quiet')}
      </div>
    </section>`;
  }

  function enhanceLobbyDom() {
    const setupEl = app.querySelector('.dSetup');
    if (!setupEl) return;

    if (!active) {
      // Offer 1-click "Jadikan Room Online" inside regular Co-op Lobby
      const tools = app.querySelector('.duoNav .miniTools');
      if (tools && !tools.querySelector('[data-act="on-host-current"]')) {
        tools.insertAdjacentHTML('afterbegin', btn('on-host-current', icon('globe8') + ' Main Online', 'dbGold'));
      }
      return;
    }

    setupEl.insertAdjacentHTML('afterbegin', renderOnlineLobbyBanner());

    const isHost = seat === 0;
    const joinedCount = room.players.filter(p => p.joined).length;
    // Update Start button label & state for Online Room
    const startBtn = app.querySelector('[data-act="co-start"]');
    if (startBtn) {
      if (isHost) {
        const readyToStart = lobbyValid() && joinedCount >= 2;
        startBtn.disabled = !readyToStart;
        startBtn.innerHTML = joinedCount < 2
          ? `Menunggu pemain lain (${joinedCount}/${room.count})...`
          : `${icon('globe8')} Mulai Online (${joinedCount}/${room.count} pemain) ${icon('next')}`;
      } else {
        startBtn.disabled = true;
        startBtn.innerHTML = `Menunggu Host (P1) memulai...`;
      }
    }

    // Lock Host-only controls for Guests so they don't overwrite Host's scenario/player count
    if (!isHost) {
      for (const el of app.querySelectorAll('.playersBar button, .sceneLine button, .coLaunch .seg button, [data-act^="co-first-"]')) {
        el.disabled = true;
        el.title = 'Diatur oleh Host (P1)';
      }
      // Also prevent guest from editing other players' heroes/decks when clicking another seat tab
      if (lobby.focus !== seat) {
        for (const el of app.querySelectorAll('.partyEditor .sixHeroes button[data-act^="co-choose-"], .partyEditor [data-act^="co-edit-"], .partyEditor [data-act^="co-auto-"], .partyEditor [data-act^="co-load-"], .partyEditor [data-act^="co-support-"]')) {
          el.disabled = true;
          el.title = 'Kursi milik pemain lain';
        }
      }
    }
  }

  function enhanceTableDom() {
    if (!active || !room || !duoPlaying) return;

    if (S?.end) {
      // On Victory / Defeat screen in Online Mode, adapt buttons for Host vs Guest
      const pass = app.querySelector('.passScreen');
      if (pass) {
        pass.insertAdjacentHTML('afterbegin', `<div class="onHeaderBar" style="margin-bottom:10px"><span class="onHeaderCode">🌐 ${attr(code)}</span><span>Kursi P${seat + 1}</span></div>`);
        if (seat !== 0) {
          for (const b of pass.querySelectorAll('[data-act="co-next"], [data-act="co-retry"]')) {
            b.disabled = true;
            b.textContent = 'Menunggu Host (P1)...';
          }
        }
      }
      return;
    }

    const isMine = P?.p === seat;
    // 1. Remove irrelevant "Tutup tangan" button in Online Mode (each player has their own private device!)
    const header = app.querySelector('.coHeader');
    if (header) {
      const lockBtn = header.querySelector('[data-act="co-lock"]');
      if (lockBtn) lockBtn.remove();
    }
    const handLockBtn = app.querySelector('.handDeck [data-act="co-lock"]');
    if (handLockBtn) handLockBtn.remove();

    // 2. Customize Right Command Panel with compact Online Room Strip, My Turn vs Waiting panel & Tactical Chat
    const right = app.querySelector('.coRight');
    const decision = app.querySelector('.coRight .decision');
    if (right) {
      right.classList.toggle('onMyTurn', isMine);
      const pills = room.players.map((pl, i) => `<span class="onSeatChip ${i === seat ? 'me' : ''} ${P?.p === i ? 'acting' : ''}"><i class="onDot ${pl.online ? 'live' : ''}" data-ondot="${i}"></i>P${i + 1}${pl.name ? ' ' + attr(pl.name.slice(0, 10)) : ''}</span>`).join('');
      right.insertAdjacentHTML('afterbegin', `<div class="onHeaderBar">
        <div class="onHeaderTop">
          <span class="onHeaderCode" title="Klik untuk salin kode" data-act="on-copy-code" style="cursor:pointer">🌐 ${attr(code)}</span>
          <span class="onTurnBadge ${isMine ? 'mine' : 'wait'}">${isMine ? '⚡ Giliranmu' : '⏳ Giliran P' + ((P?.p ?? 0) + 1)}</span>
        </div>
        <div class="onSeats">${pills}</div>
      </div>`);
    }

    if (decision && !isMine && P) {
      decision.innerHTML = `<div class="onWaitBox">
        <div class="onPulse"><i></i> Sinkronisasi Online · Room ${attr(code)}</div>
        <h3>Menunggu ${attr(seatDisplayName(P.p))}</h3>
        <p><b>${S.setting ? 'Persiapan awal' : phases[S.phase]}</b> · ${attr(P.title)}</p>
        <p style="font-size:12px;color:#93b6bd">Tanganmu tetap aman dan hanya terlihat di layarmu. Kamu tetap bisa klik kartu di meja untuk membaca detailnya.</p>
      </div>`;
    }

    if (right) {
      right.insertAdjacentHTML('beforeend', renderChatWidget());
      const logBox = right.querySelector('.onChatLog');
      if (logBox) logBox.scrollTop = logBox.scrollHeight;
    }
  }

  function handleAction(a) {
    if (a === 'on-open') { openOnlineModal(); return true; }
    if (a === 'on-host-current') {
      const def = savedName() || 'Pemain 1';
      if (!canUseOnline()) { openOnlineModal(); return true; }
      createRoom(def, lobby?.seats?.length || 2, lobby ? structuredClone(lobby) : null);
      return true;
    }
    if (a === 'on-create') {
      const name = document.getElementById('onHostName')?.value || 'Pemain 1';
      const count = document.getElementById('onHostCount')?.value || '2';
      createRoom(name, count);
      return true;
    }
    if (a === 'on-join') {
      const name = document.getElementById('onJoinName')?.value || 'Petualang';
      const joinCode = document.getElementById('onJoinCode')?.value || '';
      joinRoom(joinCode, name);
      return true;
    }
    if (a === 'on-rejoin') {
      const s = readSession();
      if (s) joinRoom(s.code, s.name, s.token);
      return true;
    }
    if (a === 'on-copy-code') { copyText(code, 'Kode Room ' + code); return true; }
    if (a === 'on-copy-link') { copyText(inviteUrl(), 'Link undangan'); return true; }
    if (a === 'on-leave') {
      popup('Keluar dari Room Online?', `<p>Kamu akan terputus dari Room <b>${attr(code)}</b>.</p>${btn('on-leave-yes', 'Keluar Room', 'primary') + btn('close', 'Batal', 'choice')}`);
      return true;
    }
    if (a === 'on-leave-yes') { modal.close(); leaveRoom(true); return true; }
    if (a.startsWith('on-quick-')) {
      const idx = +a.slice(9);
      if (QUICK_PINGS[idx]) sendChat(QUICK_PINGS[idx][1]);
      return true;
    }
    return false;
  }

  function maybeAutoOpenInvite() {
    if (initialUrlHandled || typeof location === 'undefined') return;
    initialUrlHandled = true;
    try {
      const invite = new URLSearchParams(location.search).get('room');
      if (invite && canUseOnline()) {
        const clean = invite.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        if (clean.length >= 4) {
          setTimeout(() => openOnlineModal(clean), 80);
        }
      }
    } catch {}
  }

  // Bind chat form submit cleanly via event delegation
  if (typeof document !== 'undefined') {
    document.addEventListener('submit', ev => {
      const form = ev.target?.closest?.('form[data-on-chat]');
      if (!form) return;
      ev.preventDefault();
      const inp = form.querySelector('input');
      const txt = inp?.value?.trim();
      if (!txt) return;
      inp.value = '';
      sendChat(txt);
    });
    document.addEventListener('visibilitychange', () => {
      if (active) schedulePoll();
    });
  }

  function stats() {
    return {
      active,
      code,
      seat,
      ver: room?.ver || 0,
      status: room?.status || null,
      playersJoined: room ? room.players.filter(p => p.joined).length : 0,
      myTurn: active && duoPlaying && P?.p === seat,
      chatCount: room?.chat?.length || 0
    };
  }

  return {
    get active() { return active; },
    get seat() { return seat; },
    get code() { return code; },
    get room() { return room; },
    canUseOnline,
    openOnlineModal,
    createRoom,
    joinRoom,
    pushLobby,
    hostStartMatch,
    submitMove,
    sendChat,
    hostRematch,
    leaveRoom,
    enhanceLobbyDom,
    enhanceTableDom,
    handleAction,
    maybeAutoOpenInvite,
    stats
  };
})();
if (typeof window !== 'undefined') window.OnlineCoop = OnlineCoop;

// Hook cleanly into Hub, Lobby, Table, and Stage3D without breaking local Play or Node tests
{
  const baseNew8 = new8;
  new8 = function () {
    baseNew8();
    const list = modal.querySelector?.('.modeList');
    if (list && !list.querySelector('[data-act="on-open"]')) {
      list.insertAdjacentHTML('beforeend', btn('on-open', icon('globe8') + '<span><strong>Kooperatif Online</strong><small>Main bareng 2–4 pemain di HP/laptop berbeda pakai Kode Room.</small></span>' + icon('next'), 'modeChoice'));
    }
  };

  const baseRenderLobby = renderLobby;
  renderLobby = function () {
    baseRenderLobby();
    OnlineCoop.enhanceLobbyDom();
    if (typeof Stage3D !== 'undefined') Stage3D.sync();
  };

  const baseShowDuo = showDuo;
  showDuo = function () {
    if (OnlineCoop.active && duoPlaying && !S?.end) {
      seenBy = OnlineCoop.seat;
    }
    baseShowDuo();
    OnlineCoop.enhanceTableDom();
    if (typeof Stage3D !== 'undefined') Stage3D.sync();
  };

  const baseLockDuo = lockDuo;
  lockDuo = function () {
    if (OnlineCoop.active && duoPlaying && !S?.end) {
      seenBy = OnlineCoop.seat;
      return showDuo();
    }
    return baseLockDuo();
  };

  const baseAction = action;
  action = function (a) {
    if (typeof a === 'string' && a.startsWith('on-')) {
      if (OnlineCoop.handleAction(a)) return;
    }
    return baseAction(a);
  };

  const baseDuoAction = duoAction;
  duoAction = function (a) {
    if (!OnlineCoop.active) return baseDuoAction(a);

    const [op, k] = a.split('-');
    const p = +k;

    // Intercept gameplay decisions -> sync via /api/room
    if (op === 'do') {
      if (!P || P.p !== OnlineCoop.seat || !P.opts[p]) return;
      OnlineCoop.submitMove(p);
      return;
    }

    // Card clicks during another player's turn -> read-only inspect only
    if (op === 'card') {
      const c = cache.get(p);
      if (!c) return;
      if (P?.p !== OnlineCoop.seat) return coRead(c);
      const idx = optionFor(c);
      if (idx >= 0 && ['select', 'target'].includes(P.mode)) {
        OnlineCoop.submitMove(idx);
        return;
      }
      return coRead(c);
    }

    // Intercept Host Start / Retry / Next Chapter -> broadcast to room
    if (op === 'start') {
      if (OnlineCoop.seat !== 0 || !lobbyValid()) return;
      const b = lobby;
      const camp = b.campaign ? { ...(b.camp || { log: [], fallen: [], items: [], support: !!b.gift, legacyFrom: b.gift }), penalty: penalty2() } : null;
      const config = { seats: structuredClone(b.seats), first: b.first, sc: b.sc, detail: b.detail, easy: b.easy, seed: seed(), camp, id: b.id || chronicleId() };
      OnlineCoop.hostStartMatch(config);
      return;
    }
    if (op === 'retry') {
      if (OnlineCoop.seat !== 0) return;
      const nextCfg = { ...coConfig, seed: seed(), id: S.end?.win ? chronicleId() : coConfig.id };
      OnlineCoop.hostRematch({ config: nextCfg });
      return;
    }
    if (op === 'next') {
      if (OnlineCoop.seat !== 0) return;
      const c = coop.summary();
      const nextLobby = structuredClone(coConfig);
      nextLobby.focus = 0;
      nextLobby.previous = nextLobby.seats.map(s => [...s.ids]);
      nextLobby.sc++;
      nextLobby.camp = c;
      nextLobby.campaign = true;
      for (const s of nextLobby.seats) { s.auto = false; s.ids = s.ids.map(i => c.fallen.includes(i) ? null : i); }
      OnlineCoop.hostRematch({ lobby: nextLobby });
      return;
    }
    if (op === 'menu') {
      baseDuoAction(a);
      const m = modal;
      if (m && typeof m.innerHTML === 'string' && !m.innerHTML.includes('on-leave')) {
        m.innerHTML = m.innerHTML.replace(dBtn('home', 'Rombongan baru', 'choice'), btn('on-copy-link', 'Salin link undangan', 'choice') + btn('on-leave', 'Keluar Room Online', 'choice'));
      }
      return;
    }

    // Block Host-only lobby changes for Guests
    if (OnlineCoop.seat !== 0 && ['size', 'resize', 'first', 'level', 'detail', 'scenario'].includes(op)) return;
    if (OnlineCoop.seat !== 0 && ['choose', 'pick', 'auto', 'fill', 'load', 'use', 'edit', 'support'].includes(op) && p !== OnlineCoop.seat) return;

    const res = baseDuoAction(a);
    // Sync lobby mutations to /api/room
    if (['focus', 'size', 'resize', 'first', 'level', 'detail', 'scenario', 'pick', 'auto', 'fill', 'use', 'support'].includes(op) && !duoPlaying && lobby) {
      if (op !== 'focus') OnlineCoop.pushLobby();
    }
    return res;
  };

  // Sync deck editor save back to Online Lobby when returning from Edit Dek
  const baseShowDeckBack = typeof dbAction === 'function' ? dbAction : null;
  if (baseShowDeckBack) {
    dbAction = function (a) {
      const wasEditing = duoEdit !== null;
      const res = baseShowDeckBack(a);
      if (wasEditing && OnlineCoop.active && duoEdit === null && !duoPlaying && lobby) {
        OnlineCoop.pushLobby();
      }
      return res;
    };
  }

  const baseMain8 = main8;
  main8 = function () {
    if (OnlineCoop.active) OnlineCoop.leaveRoom(false);
    baseMain8();
    OnlineCoop.maybeAutoOpenInvite();
  };
}
