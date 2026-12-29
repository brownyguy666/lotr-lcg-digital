# Architecture

[README](README.md) · [Architecture](ARCHITECTURE.md)

Proyek ini disusun dalam **4 lapisan modular satu arah** (mengadaptasi prinsip arsitektur *headless-first* dari `marvel-champions-digital-game`). Grafik dependensinya bersifat **ketat dan satu arah**:

`client → cards → engine → content`

Seluruh aturan lapisan ini dijaga secara otomatis oleh [`tests/architecture.guard.cjs`](tests/architecture.guard.cjs) setiap kali `npm test` dijalankan: **`content`**, **`engine`**, dan **`cards`** berjalan **100% *headless*** (haram menyentuh `document`, `window`, `THREE`, `AudioContext`, atau `localStorage`), sehingga ribuan simulasi pertempuran, kampanye, dan pengujian ekspansi dapat dijalankan langsung di Node.js tanpa menyalakan UI.

```text
lotr-lcg/
├── src/
│   ├── content/        # (@lotr/content) Skema data kartu, metadata skenario, starter decks, & JSON per-pack
│   │   ├── meta.json   # Definisi 14 encounter_decks & 6 starter_decks resmi
│   │   ├── packs/      # Satu berkas JSON terisolasi per produk (mec101.json .. mec108.json)
│   │   ├── schema.ts   # Kontrak tipe TypeScript & validator integritas dataset
│   │   └── loader.cjs  # Perakit & pemeriksa referensi lintas-pack saat build/test
│   │
│   ├── engine/         # (@lotr/engine) 100% Headless Rules Engine (1–4 kursi, nol ketergantungan UI)
│   │   ├── types.ts    # 16 tipe kartu, zona, AtomicIntent, ContinuationStep, PendingPrompt
│   │   ├── state.ts    # Flat serializable GameState, sensor privasi penonton/online, EpicCoordinator
│   │   ├── layers.ts   # Continuous 5-Layer State Calculator + Layer-2 Snapshot bebas siklus
│   │   ├── scheduler.ts# Antrean 7 fase, pemeriksaan pertemuan berputar, dry-run legality, replay
│   │   ├── dsl.ts      # Primitif CardRegistry & Effects deklaratif
│   │   ├── pipeline/   # 4-Tier Event Pipeline (resources, legality, triggers, mutations, runner, decisions)
│   │   └── runtime/    # Mesin permainan aktif headless (deck-builder, shared-rules, solo-game, coop-game)
│   │
│   ├── cards/          # (@lotr/cards) Ability DSL yang dapat dipakai ulang & skrip kartu per ekspansi
│   │   ├── dsl/        # Building blocks kemampuan kartu (attachedStatBoost, stagingTraitAura, valour, dll.)
│   │   ├── catalog.ts  # Hidrasi @lotr/content menjadi CardDefinition ketat
│   │   ├── helpers.ts  # Kueri meja murni berbasis Layer-2 Snapshot
│   │   ├── scenarios.ts# Definisi 14 skenario & 4 mode kampanye
│   │   ├── bridge.ts   # Proyektor state meja live <-> GameState V2 & pembuat pertandingan V2 mandiri
│   │   └── mec101..108 # Satu modul aturan deklaratif per ekspansi
│   │
│   └── client/         # (@lotr/client) Pure View Mirror atas state engine (tidak pernah menjadi otoritas aturan)
│       ├── styles/     # Stylesheet berlapis & token desain CSS
│       ├── views/      # Layar panel: Menu Utama (hub), Hall of Fame (chronicle), Ekspansi, Pintasan
│       ├── table2d/    # Meja 2D Solo & Kooperatif, Setup, Penyusun Dek, Jurnal Kampanye, & Penasihat Taktis
│       ├── table3d/    # Meja 3D Three.js modular (config-and-state, textures, environment, board-sync, vfx-and-input)
│       ├── audio/      # Mixer MP3 offline & Web Audio
│       └── live/       # Klien ruang Online Co-op & Mode Penonton (opt-in, berbasis command log)
│
├── api/                # Vercel Serverless live game rooms (api/room.js)
├── assets/             # Font, 32 MP3 audio, ikon PWA, ilustrasi kartu, & vendor Three.js
├── scripts/            # Perkakas build media & rute latihan (pictures.cjs, audio.cjs, route.cjs, live.cjs)
├── tests/              # Suite pengujian otomatis terstruktur (guard, engine/, packs/, client/, fixtures/)
└── dist/               # Output web PWA Vercel & bundel offline satu berkas (LOTR-v1.0.html)
```

## Tanggung Jawab Setiap Lapisan

| Lapisan | Tujuan & Batasan Ketat |
| :--- | :--- |
| **`src/content/`** | Menyimpan data kartu ternormalisasi per ekspansi (`packs/mec101.json` s.d. `mec108.json`), komposisi dek pertemuan, dan dek pemula. Tidak boleh mengimpor `engine`, `cards`, maupun `client`. |
| **`src/engine/`** | Mesin aturan otoritatif yang sepenuhnya *headless*: kalkulasi 5 lapis, pipeline 4 tingkat (`Cannot/Immune → Cancel/Instead → Mutasi + Forced → Response/Action`), validasi dek, aksi legal, dan log perintah deterministik. Tidak boleh mengimpor `cards` maupun `client`. |
| **`src/cards/`** | Menerjemahkan teks kartu tercetak menjadi aturan deklaratif menggunakan *reusable builders* di `src/cards/dsl/abilities.ts`, satu modul per ekspansi, beserta skenario dan kampanye. Hanya boleh mengimpor `engine` dan `content`. |
| **`src/client/`** | Dua lapisan visual di atas satu state engine: **Three.js (`table3d/`)** untuk permukaan meja 3D, pencahayaan skenario/lokasi, token fisik, dan koreografi VFX; serta **Panel HTML/CSS (`views/` & `table2d/`)** untuk menu, penyusun dek, lobi, jurnal kampanye, Hall of Fame, dan mode 2D. |
| **`api/` & `client/live/`** | Bermain online bersifat *opt-in* (mode Solo & Kooperatif lokal 100% berjalan offline tanpa membuka koneksi jaringan). Semua peserta menyinkronkan log keputusan deterministik yang sama, sementara penonton menerima proyeksi dengan tangan pemain tersensor. |

## Panduan Menambah Ekspansi Baru (`MEC109` dst.)

Dengan pemisahan folder ini, pengerjaan ekspansi baru tetap fokus pada folder spesifik tanpa menyentuh keseluruhan kode:

1. **Data Kartu (`src/content/`)**: Tambahkan `src/content/packs/mec109.json`, daftarkan `'mec109'` pada `PACK_ORDER` di `src/content/loader.cjs`, dan tambahkan komposisi skenarionya di `src/content/meta.json`.
2. **Kemampuan Kartu (`src/cards/`)**: Buat `src/cards/mec109.ts` memakai *reusable builders* dari `src/cards/dsl/abilities.ts` (tambahkan *builder* baru ke `dsl/abilities.ts` bila mekaniknya akan dipakai ulang oleh banyak kartu), lalu daftarkan di `src/cards/index.ts` & `src/cards/scenarios.ts`.
3. **Mekanik Sistem Baru (`src/engine/`)**: Hanya sentuh `src/engine/` apabila ekspansi memperkenalkan aturan kerangka baru (mis. *The One Ring* / *Fellowship Sphere* di `MEC109` atau *Sailing* di `MEC111`).
4. **Pengujian Headless (`tests/packs/`)**: Tambahkan `tests/packs/test-mec109.cjs` yang menguji seluruh kartu, skenario, dan kampanye secara *headless*, lalu jalankan `npm run build` dan `npm test`.
