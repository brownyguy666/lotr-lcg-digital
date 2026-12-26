import crypto from 'node:crypto';
import { getCache } from '@vercel/functions';

const ROOM_TTL_SECONDS = 6 * 60 * 60; // 6 hours
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const localMemoryStore = new Map();
const warmRooms = new Map(); // Fluid Compute in-process monotonic merge cache

function pickNewerRoom(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  const ah = a.hist?.length || 0, bh = b.hist?.length || 0;
  if (a.status === 'playing' && b.status === 'playing' && ah !== bh) return ah > bh ? a : b;
  if ((a.ver || 0) !== (b.ver || 0)) return (a.ver || 0) > (b.ver || 0) ? a : b;
  return (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b;
}

function getStore() {
  if (process.env.VERCEL) {
    const cache = getCache({ namespace: 'lotr-rooms' });
    return {
      async get(code) {
        const cached = await cache.get('room:' + code);
        const warm = warmRooms.get(code);
        let room = pickNewerRoom(cached ? structuredClone(cached) : null, warm ? structuredClone(warm) : null);
        if (!room) return null;
        // Catch up any immutable step records written by another instance while main room key replicates
        if (room.status === 'playing' && Array.isArray(room.hist) && room.matchId) {
          let advanced = false;
          for (let guard = 0; guard < 16; guard++) {
            const stepRec = await cache.get('step:' + code + ':' + room.matchId + ':' + room.hist.length);
            if (!stepRec || typeof stepRec.act !== 'number') break;
            room.hist.push(stepRec.act);
            room.ver = Math.max(room.ver + 1, stepRec.ver || room.ver + 1);
            room.updatedAt = Math.max(room.updatedAt || 0, stepRec.ts || Date.now());
            advanced = true;
          }
          if (advanced) warmRooms.set(code, structuredClone(room));
        }
        return room;
      },
      async set(code, room, newStep = null) {
        warmRooms.set(code, structuredClone(room));
        const writes = [
          cache.set('room:' + code, room, {
            ttl: ROOM_TTL_SECONDS,
            tags: ['room:' + code],
            name: 'lotr-room'
          })
        ];
        if (newStep && room.matchId) {
          writes.push(cache.set('step:' + code + ':' + room.matchId + ':' + newStep.step, newStep, {
            ttl: ROOM_TTL_SECONDS,
            tags: ['room:' + code],
            name: 'lotr-step'
          }));
        }
        await Promise.all(writes);
      }
    };
  }
  return {
    async get(code) {
      const entry = localMemoryStore.get(code);
      if (!entry) return null;
      if (Date.now() > entry.exp) {
        localMemoryStore.delete(code);
        return null;
      }
      return structuredClone(entry.data);
    },
    async set(code, room) {
      localMemoryStore.set(code, {
        data: structuredClone(room),
        exp: Date.now() + ROOM_TTL_SECONDS * 1000
      });
    }
  };
}

function randomCode(len = 6) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

function randomToken() {
  return crypto.randomBytes(18).toString('base64url');
}

function cleanCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function cleanName(raw, fallback = 'Petualang') {
  const s = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 22);
  return s || fallback;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate'
    }
  });
}

function publicRoom(room) {
  const now = Date.now();
  const specs = (room.spectators || []).filter(s => (now - (s.lastSeen || 0)) < 35000);
  return {
    code: room.code,
    ver: room.ver,
    status: room.status,
    count: room.count,
    updatedAt: room.updatedAt,
    players: room.players.map(p => ({
      seat: p.seat,
      name: p.name,
      joined: !!p.joined,
      online: !!p.joined && (now - (p.lastSeen || 0)) < 25000,
      isHost: p.seat === 0
    })),
    spectators: specs.map(s => ({ name: s.name })),
    spectatorCount: specs.length,
    resumeMeta: room.resumeMeta || null,
    lobby: room.lobby,
    config: room.config,
    hist: room.hist,
    chat: room.chat || []
  };
}

function ensureSeatSlots(room, count) {
  const target = Math.max(2, Math.min(4, Number(count) || 2));
  room.count = target;
  while (room.players.length < target) {
    room.players.push({ seat: room.players.length, name: '', token: '', joined: false, lastSeen: 0 });
  }
  if (room.players.length > target) room.players.length = target;
}

function findPlayerByToken(room, token) {
  if (!token) return null;
  return room.players.find(p => p.joined && p.token && p.token === token) || null;
}

function findSpectatorByToken(room, token) {
  if (!token || !Array.isArray(room.spectators)) return null;
  return room.spectators.find(s => s.token && s.token === token) || null;
}

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const code = cleanCode(url.searchParams.get('code'));
    const clientVer = Number(url.searchParams.get('v') || 0);
    const seatParam = url.searchParams.get('seat');
    const token = url.searchParams.get('token') || '';
    if (!code) return json({ ok: false, error: 'Kode room wajib diisi.' }, 400);

    const store = getStore();
    const room = await store.get(code);
    if (!room) return json({ ok: false, error: 'Room tidak ditemukan atau sudah kedaluwarsa.' }, 404);

    // Opportunistic lightweight presence heartbeat (players & spectators)
    if (seatParam !== null && token) {
      const seat = Number(seatParam);
      if (seat === -1) {
        const sp = findSpectatorByToken(room, token);
        if (sp && (Date.now() - (sp.lastSeen || 0)) > 10000) {
          sp.lastSeen = Date.now();
          await store.set(code, room);
        }
      } else {
        const pl = room.players[seat];
        if (pl && pl.joined && pl.token === token && (Date.now() - (pl.lastSeen || 0)) > 10000) {
          pl.lastSeen = Date.now();
          await store.set(code, room);
        }
      }
    }

    const now = Date.now();
    const activeSpecs = (room.spectators || []).filter(s => (now - (s.lastSeen || 0)) < 35000).length;
    if (clientVer > 0 && room.ver === clientVer) {
      return json({
        ok: true,
        unchanged: true,
        ver: room.ver,
        spectatorCount: activeSpecs,
        online: room.players.map(p => !!p.joined && (now - (p.lastSeen || 0)) < 25000)
      });
    }

    return json({ ok: true, room: publicRoom(room) });
  } catch (err) {
    console.error('GET /api/room error:', err);
    return json({ ok: false, error: 'Gagal memuat status room.' }, 500);
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'Format permintaan tidak valid.' }, 400);
    const op = String(body.op || '');
    const store = getStore();
    const now = Date.now();

    if (op === 'create') {
      const lobby = body.lobby;
      if (!lobby || !Array.isArray(lobby.seats) || lobby.seats.length < 2 || lobby.seats.length > 4) {
        return json({ ok: false, error: 'Konfigurasi rombongan 2–4 pemain tidak valid.' }, 400);
      }
      let code = randomCode(6);
      for (let tries = 0; tries < 5; tries++) {
        if (!(await store.get(code))) break;
        code = randomCode(6);
      }
      const token = randomToken();
      const hostName = cleanName(body.name, 'Pemain 1');
      const count = lobby.seats.length;
      const players = Array.from({ length: count }, (_, idx) => (
        idx === 0
          ? { seat: 0, name: hostName, token, joined: true, lastSeen: now }
          : { seat: idx, name: '', token: '', joined: false, lastSeen: 0 }
      ));
      const resumeCfg = body.savedConfig && Array.isArray(body.savedConfig.seats) ? body.savedConfig : null;
      const resumeHist = resumeCfg && Array.isArray(body.savedHist) ? body.savedHist : null;
      const room = {
        code,
        ver: 1,
        status: 'lobby',
        count,
        createdAt: now,
        updatedAt: now,
        players,
        spectators: [],
        lobby,
        config: resumeCfg,
        hist: resumeHist || [],
        resumeMeta: resumeCfg ? { round: Number(body.savedRound || 1), steps: (resumeHist || []).length } : null,
        chat: [{ seat: 0, name: hostName, text: resumeCfg ? 'Membuka room lanjutan sesi tersimpan (Ronde ' + (body.savedRound || 1) + ').' : 'Membuka room kooperatif online.', ts: now, sys: true }]
      };
      await store.set(code, room);
      return json({ ok: true, code, seat: 0, token, room: publicRoom(room) });
    }

    const code = cleanCode(body.code);
    if (!code) return json({ ok: false, error: 'Kode room wajib diisi.' }, 400);
    const room = await store.get(code);
    if (!room) return json({ ok: false, error: 'Room ' + code + ' tidak ditemukan atau sudah berakhir.' }, 404);

    if (op === 'watch') {
      room.spectators = Array.isArray(room.spectators) ? room.spectators.filter(s => (now - (s.lastSeen || 0)) < 60000) : [];
      if (body.token) {
        const existingSp = findSpectatorByToken(room, body.token);
        if (existingSp) {
          existingSp.lastSeen = now;
          if (body.name) existingSp.name = cleanName(body.name, existingSp.name);
          await store.set(code, room);
          return json({ ok: true, code, seat: -1, spectator: true, token: existingSp.token, room: publicRoom(room) });
        }
      }
      const spToken = randomToken();
      const spName = cleanName(body.name, 'Penonton');
      room.spectators.push({ name: spName, token: spToken, lastSeen: now });
      room.ver++;
      room.updatedAt = now;
      room.chat = [...(room.chat || []).slice(-13), { seat: -1, name: spName, text: 'Bergabung sebagai penonton 👁', ts: now, sys: true }];
      await store.set(code, room);
      return json({ ok: true, code, seat: -1, spectator: true, token: spToken, room: publicRoom(room) });
    }

    if (op === 'join') {
      // Reconnect with existing token if matching
      if (body.token) {
        const existing = findPlayerByToken(room, body.token);
        if (existing) {
          existing.lastSeen = now;
          if (body.name) existing.name = cleanName(body.name, existing.name);
          room.updatedAt = now;
          await store.set(code, room);
          return json({ ok: true, code, seat: existing.seat, token: existing.token, room: publicRoom(room) });
        }
      }
      if (room.status !== 'lobby') {
        return json({ ok: false, error: 'Permainan sudah dimulai. Hanya pemain yang sudah terdaftar dapat menyambung ulang.' }, 409);
      }
      const desired = body.seat != null ? Number(body.seat) : -1;
      let slot = null;
      if (desired >= 0 && desired < room.players.length && !room.players[desired].joined) {
        slot = room.players[desired];
      } else {
        slot = room.players.find(p => !p.joined) || null;
      }
      if (!slot) return json({ ok: false, error: 'Semua kursi di room ' + code + ' sudah penuh.' }, 409);

      const token = randomToken();
      const playerName = cleanName(body.name, 'Pemain ' + (slot.seat + 1));
      slot.name = playerName;
      slot.token = token;
      slot.joined = true;
      slot.lastSeen = now;
      room.ver++;
      room.updatedAt = now;
      room.chat = [...(room.chat || []).slice(-13), { seat: slot.seat, name: playerName, text: 'Bergabung ke kursi P' + (slot.seat + 1) + '.', ts: now, sys: true }];
      await store.set(code, room);
      return json({ ok: true, code, seat: slot.seat, token, room: publicRoom(room) });
    }

    const actor = findPlayerByToken(room, body.token);
    const spectatorActor = !actor ? findSpectatorByToken(room, body.token) : null;
    if (!actor && !spectatorActor) return json({ ok: false, error: 'Sesi pemain tidak valid untuk room ini.' }, 403);
    if (actor) actor.lastSeen = now;
    if (spectatorActor) spectatorActor.lastSeen = now;

    if (op === 'chat') {
      const text = String(body.text || '').trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!text) return json({ ok: false, error: 'Pesan kosong.' }, 400);
      const senderSeat = actor ? actor.seat : -1;
      const senderName = actor ? actor.name : (spectatorActor.name + ' 👁');
      room.chat = [...(room.chat || []).slice(-13), { seat: senderSeat, name: senderName, text, ts: now }];
      room.ver++;
      room.updatedAt = now;
      await store.set(code, room);
      return json({ ok: true, room: publicRoom(room) });
    }

    if (op === 'leave') {
      if (spectatorActor) {
        room.spectators = (room.spectators || []).filter(s => s.token !== spectatorActor.token);
      } else if (room.status === 'lobby' && actor.seat !== 0) {
        const leftName = actor.name;
        actor.joined = false;
        actor.name = '';
        actor.token = '';
        actor.lastSeen = 0;
        room.chat = [...(room.chat || []).slice(-13), { seat: actor.seat, name: leftName, text: 'Keluar dari lobby.', ts: now, sys: true }];
      } else if (actor) {
        actor.lastSeen = 0;
      }
      room.ver++;
      room.updatedAt = now;
      await store.set(code, room);
      return json({ ok: true });
    }

    if (!actor) return json({ ok: false, error: 'Penonton hanya dapat menyaksikan meja dan mengirim chat.' }, 403);

    if (op === 'update_lobby') {
      if (room.status !== 'lobby') return json({ ok: false, error: 'Room sudah berjalan.' }, 409);
      const nextLobby = body.lobby;
      if (!nextLobby || !Array.isArray(nextLobby.seats) || nextLobby.seats.length < 2 || nextLobby.seats.length > 4) {
        return json({ ok: false, error: 'Data lobby tidak valid.' }, 400);
      }
      if (actor.seat === 0) {
        room.lobby = nextLobby;
        ensureSeatSlots(room, nextLobby.seats.length);
      } else {
        // Guest may update their own seat (heroes/deck/support) without overwriting Host's scenario settings
        if (!room.lobby || !room.lobby.seats || !room.lobby.seats[actor.seat]) {
          return json({ ok: false, error: 'Kursi tidak ditemukan.' }, 400);
        }
        if (nextLobby.seats[actor.seat]) {
          // If guest swapped a hero with another seat, sync full seats array safely when count matches
          if (nextLobby.seats.length === room.lobby.seats.length) {
            room.lobby.seats = nextLobby.seats;
          }
        }
      }
      room.ver++;
      room.updatedAt = now;
      await store.set(code, room);
      return json({ ok: true, room: publicRoom(room) });
    }

    if (op === 'start') {
      if (actor.seat !== 0) return json({ ok: false, error: 'Hanya Host (P1) yang dapat memulai permainan.' }, 403);
      if (!body.config || !Array.isArray(body.config.seats)) {
        return json({ ok: false, error: 'Konfigurasi permainan tidak lengkap.' }, 400);
      }
      room.status = 'playing';
      room.matchId = randomToken().slice(0, 8);
      room.config = body.config;
      room.hist = Array.isArray(body.hist) ? body.hist.filter(v => Number.isInteger(v) && v >= 0) : [];
      room.resumeMeta = null;
      room.ver++;
      room.updatedAt = now;
      room.chat = [...(room.chat || []).slice(-13), { seat: 0, name: actor.name, text: room.hist.length ? 'Melanjutkan permainan tersimpan secara online!' : 'Memulai permainan online!', ts: now, sys: true }];
      await store.set(code, room);
      return json({ ok: true, room: publicRoom(room) });
    }

    if (op === 'move') {
      if (room.status !== 'playing') return json({ ok: false, error: 'Permainan belum dimulai.' }, 409);
      const step = Number(body.step);
      const act = Number(body.act);
      if (!Number.isInteger(step) || !Number.isInteger(act) || act < 0) {
        return json({ ok: false, error: 'Langkah tidak valid.' }, 400);
      }
      // Self-heal if distributed cache read lagged behind rapid consecutive turns (e.g. Mainkan -> Bayar otomatis)
      if (step > room.hist.length && Array.isArray(body.knownHist) && body.knownHist.length === step) {
        const validPrefix = room.hist.every((v, idx) => body.knownHist[idx] === v)
          && body.knownHist.every(v => Number.isInteger(v) && v >= 0);
        if (validPrefix) {
          room.hist = [...body.knownHist];
        }
      }
      if (step !== room.hist.length) {
        return json({ ok: true, stale: true, room: publicRoom(room) });
      }
      room.hist.push(act);
      room.ver++;
      room.updatedAt = now;
      await store.set(code, room, { step, act, seat: actor.seat, ver: room.ver, ts: now });
      return json({ ok: true, room: publicRoom(room) });
    }

    if (op === 'rematch') {
      if (actor.seat !== 0) return json({ ok: false, error: 'Hanya Host (P1) yang dapat memulai ulang atau lanjut bab.' }, 403);
      if (body.config) {
        room.status = 'playing';
        room.matchId = randomToken().slice(0, 8);
        room.config = body.config;
        room.hist = [];
        room.resumeMeta = null;
      } else if (body.lobby) {
        room.status = 'lobby';
        room.matchId = '';
        room.lobby = body.lobby;
        room.config = null;
        room.hist = [];
        room.resumeMeta = null;
        ensureSeatSlots(room, body.lobby.seats?.length || room.count);
      } else {
        return json({ ok: false, error: 'Data ulang/bab berikutnya tidak lengkap.' }, 400);
      }
      room.ver++;
      room.updatedAt = now;
      room.chat = [...(room.chat || []).slice(-13), { seat: 0, name: actor.name, text: body.config ? 'Memulai ulang skenario.' : 'Menyiapkan bab berikutnya di lobby.', ts: now, sys: true }];
      await store.set(code, room);
      return json({ ok: true, room: publicRoom(room) });
    }

    return json({ ok: false, error: 'Operasi tidak dikenal: ' + op }, 400);
  } catch (err) {
    console.error('POST /api/room error:', err);
    return json({ ok: false, error: 'Terjadi kesalahan server room.' }, 500);
  }
}
