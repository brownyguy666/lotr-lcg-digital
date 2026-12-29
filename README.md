# The Lord of the Rings · The Card Game Digital · v1.6

Adaptasi digital berbahasa Indonesia untuk **The Lord of the Rings: The Card Game (Revised Edition)** yang mendukung **1–4 pemain** (Solo, Kooperatif lokal bergantian, Kooperatif Online lintas perangkat, dan Mode Penonton), dilengkapi **meja 3D interaktif berbasis Three.js**, **32 berkas audio offline**, **Penyusun Dek**, **Hall of Fame & Pencapaian**, serta **Sistem Toggle Ekspansi modular (`MEC101–MEC115`)**.

🌐 **Mainkan langsung (Online):** https://lotr.alkhoirifamily.my.id  
📦 **Mainkan offline:** Unduh berkas tunggal [dist/LOTR-v1.0.html](dist/LOTR-v1.0.html) dan buka langsung di browser.  
🏗️ **Arsitektur & Panduan Ekspansi:** [ARCHITECTURE.md](ARCHITECTURE.md) (`client → cards → engine → content`)

---

## Status Konten Terpasang (v1.6)

| Kategori | Jumlah Saat Ini | Cakupan Paket Aktif |
| :--- | :---: | :--- |
| **Total Kartu Unik** | **828 kartu** | `MEC101` Core Set (138) + `MEC102` (51) + `MEC103–106` (112) + `MEC107` (75) + `MEC108` (201) + `MEC109` (175) + **`MEC110` (75)** + 1 Token |
| **Hero Tersedia** | **52 Hero** | 12 Core + 17 Dek Starter (`MEC103–106`) + 8 *Angmar Awakened* (`MEC107`) + 7 *The Fellowship of the Ring* (`MEC109`) + **8 *Dream-chaser* (`MEC110`)** |
| **Dek Starter & Rekomendasi Resmi** | **10 Dek (50 kartu)** | *Dwarves of Durin*, *Elves of Lórien*, *Defenders of Gondor*, *Riders of Rohan*, *Dúnedain Rangers*, *Elves of Rivendell*, *Stealth and Steadfastness*, *Wisdom and Wizardry*, ***Ruling Steward***, ***Elf-friend*** |
| **Skenario & Arena 3D** | **20 Skenario** | 3 Core + 2 *The Dark of Mirkwood* (`MEC102`) + 9 *Angmar Awakened* (`MEC108`) + **6 *The Fellowship of the Ring* Saga (`MEC109`)** |
| **Mode Kampanye** | **5 Mode** | **Saga *The Fellowship of the Ring* 6 Bab (`MEC109`)**, **Angmar Awakened 9 Bab (`MEC108`)**, **Mirkwood Paths 5 Bab**, Kampanye Core 3 Bab, & Mini-Kampanye 2 Bab |
| **Audio & Visual** | **32 MP3 + 3D Three.js** | 5 BGM orkestra, 3 ambience, 24 SFX Web Audio, tema arena 3D Mirkwood/Angmar/Shire/Weathertop/Moria/Amon Hen, VFX boss & 3 Cincin Peri (*Nenya/Vilya/Narya*), serta mode 2D klasik |

---

## Riwayat Progres Pengembangan (`v0.8` → `v1.6`)

### `v0.8 – v0.9` · Fondasi Mesin Aturan Core Set (`MEC101`)
- Mesin aturan deterministik penuh (7 fase resmi, jendela aksi Ringkas/Rinci, PRNG deterministik, simpan/muat berbasis riwayat pilihan, dan latihan terpandu 1 ronde).
- 138 kartu **Revised Core Set** (12 Hero, 3 skenario, Kampanye 3 Bab *Mirkwood Paths* lengkap dengan Mendor, Boon, & Burden).
- Mode Solo & Kooperatif lokal 2–4 pemain (*pass-and-play*) beserta Penyusun Dek (*Deck Workshop*).

### `v1.0` · Meja 3D Three.js, Ilustrasi Kartu & Audio Penuh
- **Meja 3D Interaktif (`stage3d.js`)**: Kartu fisik 3D bertekstur kanvas tajam, rotasi lelah 90°, kipas kartu tangan melengkung, koin bekal / kristal luka / batu kemajuan 3D, pemutar ancaman mekanis, kamera sinematik, serta tema arena khusus Mirkwood, Anduin, dan Dol Guldur.
- **Ilustrasi & Audio Offline**: Seluruh ilustrasi kartu Core Set, latar arena kustom, dan 32 berkas audio MP3 (5 BGM *crossfade*, 3 ambience lingkungan, 24 SFX polifonik).
- **Publikasi Web & Domain**: Deploy ke Vercel dengan domain kustom `lotr.alkhoirifamily.my.id`.

### `v1.1` · VFX Sinematik, Online Co-op 2–4P, Mobile UI, Mode Penonton & Hall of Fame
- **VFX & Animasi 3D**: Koreografi masuknya Boss (*Hill Troll*, *Nazgûl*, *Ungoliant’s Spawn*), kartu ikonik (*Gandalf*, *Feint*, *Forest Snare*, *A Test of Will*, *Sneak Attack*), dan artefak legendaris.
- **Online Co-op Lintas Perangkat (`online.js` + `api/room.js`)**: Bermain 2–4 pemain real-time antar browser lewat kode ruang, lengkap dengan simpan/muat sesi online, tombol bayar otomatis tersinkronisasi, dan **Mode Penonton (Spectator)** dengan privasi tangan pemain terjaga.
- **Tata Letak Mobile & Sentuh**: Dukungan *pinch-to-zoom*, *drag-pan*, *long-press inspect*, dan HUD lipat di layar vertikal/horizontal.
- **Hall of Fame & Pencapaian (`hof.js`)**: Statistik kemenangan per skenario/hero, sistem skor resmi LOTR LCG, dan lencana pencapaian.
- **Perbaikan Aturan Kampanye & Kartu**: Validasi penuh *Faramir*, efek pemulihan luka, serta aturan kampanye *Escape from Dol Guldur*.

### `v1.2` · Sistem Ekspansi Modular, *The Dark of Mirkwood* (`MEC102`), 4 Dek Starter (`MEC103–106`), & Kampanye 5 Bab
- **Manajer & Toggle Ekspansi (`expansions.js`)**: Katalog resmi 15 produk Revised (`MEC101–MEC115`) dengan filter kategori (Skenario, Kampanye, Hero, Dek Pemula, Saga) dan toggle aktif/nonaktif instan.
- **`MEC102` — *The Dark of Mirkwood***: 2 skenario penuh (*The Oath* & *The Caves of Nibin-dûm* dengan mekanik *Cave Torch* dan *Surprise Attack*), 51 kartu baru (6 Boon, 3 Burden, musuh & lokasi baru), dan **Kampanye 5 Bab *Mirkwood Paths*** yang meneruskan seluruh progres Core Bab 1–3 ke Bab 4–5 (termasuk tombol lanjut 1-klik untuk kampanye Core yang sudah tamat).
- **`MEC103–106` — 4 Dek Starter Resmi**: 17 Hero baru + 95 kartu pemain unik + 4 Dek Starter 50 kartu resmi (*Dwarves of Durin*, *Elves of Lórien*, *Defenders of Gondor*, *Riders of Rohan*) lengkap dengan mekanik *Secrecy*, *Valour*, *Silvan bounce*, dan *Rohan leave-play*.

### `v1.3` · *Angmar Awakened Hero Expansion* (`MEC107`)
- **75 Kartu Pemain Unik Baru (`#302–#376`)**:
  - **8 Hero Baru**: *Amarthiúl*, *Halbarad* (Leadership), *Aragorn*, *Dori* (Tactics), *Arwen Undómiel*, *Merry* (Spirit), *Erestor*, *Rossiel* (Lore).
  - **2 Dek Rekomendasi Resmi 50 Kartu**: *Dúnedain Rangers* & *Elves of Rivendell*.
- **Mekanik Baru di Mesin Solo & Kooperatif**:
  - **Misi Sampingan Pemain (*Player Side Quest*)**: Limit 1 per dek, pemilihan misi aktif tiap Fase Misi, efek penyelesaian ke *Victory Display* (*Send for Aid*, *Delay the Enemy*, *Double Back*, *Scout Ahead*, *Gather Information*), serta dukungan tampilan 2D & kristal kemajuan 3D.
  - **Kata Kunci `Battle` Quest**: Menggunakan **ATK** (bukan WP) saat menjalankan misi *Delay the Enemy*.
  - **Kata Kunci `Encounter` & Set-Aside**: *Ranger Summons* menyisihkan 3× *Ranger of the North* dan mengocoknya ke dek pertemuan sebagai efek tak terbatal saat terungkap.
  - **Mesin Noldor & Buang Kartu**: Pemicu *discard-from-hand* (*Arwen*, *Silver Harp*, *Galdor of the Havens*, *Erestor*, *Elven Jeweler*) serta bermain langsung dari tumpukan buang (*Elven-light*, *Lords of the Eldar*).
  - **Mekanik Khusus Lainnya**: *Favor of the Valar* (terpasang pada dial ancaman untuk menyelamatkan dari ancaman 50 → 45), *Sword-thain* (promosi sekutu unik menjadi Hero), *Valour (40+)*, serta penskalaan musuh terlibat (*Dúnedain*).

### `v1.3.5` (`v1.4-arch1`) · Fondasi Arsitektur Engine V2 (`TypeScript strict: true`)
Fondasi arsitektur full-otomasi untuk skala penuh **1.193 kartu unik (`MEC101–MEC115`, 16 tipe kartu)** di `src/engine/`:
- **5 Pilar Inti Engine V2**:
  1. **Flat Serializable `GameState` (`src/engine/state.ts`)**: Berbasis `EntityId` tanpa variabel global, menyatukan `1–4 kursi` dalam satu model seragam, sensor privasi (*State Redaction* untuk Online Co-op, `Peril`, & Penonton), serta **`EpicCoordinator`** untuk sinkronisasi **2 meja paralel** (*Epic Multiplayer* `MEC113`).
  2. **Continuous 5-Layer State Calculator (`src/engine/layers.ts`)**: `L0 Printed → L1 Text Blanking → L2 Type/Sphere/Control → L3 Constant & Lasting Modifiers → L4 Floor/Caps & 'Cannot'`, plus pemisahan zona fisik dari predikat *Virtual Engagement* (`isEngagedWith`).
  3. **4-Tier Event Resolution Pipeline (`src/engine/pipeline.ts`)**: Gerbang `Cannot/Immune` → `Cancel/Replacement ('instead')` → `Mutasi Atomik + Antrean Forced (urutan First Player)` → `Jendela Response/Action` searah jarum jam + kunci `Peril`.
  4. **Modular Step-Queue Scheduler & Explicit `PendingPrompt` (`src/engine/scheduler.ts`)**: Mendukung injeksi sub-fase dinamis (`Sailing Test` & kompas `Heading` `MEC111`, `Time X` `MEC108`, `Battle/Siege`), simulasi *Dry-Run* legalitas kartu via *state cloning*, dan *Deterministic Event-Sourcing Replay* (`seed + actionLog[]`).
  5. **Declarative Card & Scenario DSL (`src/engine/dsl.ts` & `exemplars.ts`)**: Penulisan skrip kartu deklaratif (`defineCard` / `defineScenario`) dengan kompilasi ketat `tsc --noEmit` + bundling `esbuild` otomatis di `build.cjs`.

### `v1.3.6` (`v1.4-arch2`) · Katalog DSL `MEC101–107` & View Projection Bridge
- **Migrasi 377 Kartu & 5 Skenario ke Modul TypeScript DSL (`src/cards/`)**:
  - `catalog.ts` & `helpers.ts` — Hidrasi ketat seluruh **377 kartu (`0..376`)** & **6 Dek Starter/Rekomendasi** dengan pemetaan dua arah `numericId ↔ CardCode` (`MEC101-000` .. `MEC107-376`).
  - `mec101.ts`, `mec102.ts`, `mec103_106.ts`, `mec107.ts` — Aturan lapisan, aura, mutasi tipe/bidang/trait, pembatas `Cannot`/`Immune`, interupsi `Cancel`, dan efek pengganti `instead` deklaratif untuk seluruh paket terpasang.
  - `scenarios.ts` — Definisi skenario `ScenarioDefinition` untuk 5 skenario (*Passage Through Mirkwood* s.d. *The Caves of Nibin-dûm*) beserta struktur **Kampanye 5 Bab *Mirkwood Paths***.
- **View Projection & Runtime Bridge (`src/engine/bridge.ts`)**:
  - Menyinkronkan meja aktif Solo (`1 kursi`) maupun Kooperatif (`2–4 kursi`, termasuk Online Co-op & Mode Penonton dengan sensor privasi) secara *real-time* ke `GameState` Engine V2 pada UI 2D (`ui.js`, `table.js`) dan Meja 3D (`stage3d.js`).
  - Menampilkan rincian **Kalkulasi 5-Lapis (Engine V2 · TS)** pada dialog inspeksi kartu, serta lulus uji paritas 100% antara kalkulator V1 dan V2 (`test-v2-catalog-bridge.cjs`).

### `v1.3.7` (`v1.4-arch3`) · Penguatan Hasil Audit & Otomasi Interaktif 7 Fase Engine V2
- **Perbaikan 4 Celah Teknis Kritis untuk Skala 1.193 Kartu & Online Co-op**:
  1. **Pembatalan Tahan Serialisasi (`eventUid`)**: `WHEN_REVEALED_EFFECT` kini memakai `eventUid` eksplisit dengan pembaruan *immutable* pada `continuationStack` — 100% aman meskipun `GameState` melalui `JSON.stringify`/`JSON.parse` atau `structuredClone` saat menunggu interupsi *A Test of Will*.
  2. **Prompt Target & Pilihan Deklaratif di Tengah Efek (`CARD_SCRIPT_PROMPT`)**: Mendukung `Effects.promptTarget` (otomatis disaring terhadap Tier 1 `Cannot`/`Immune`) dan `Effects.promptChoice` + `CardDefinition.promptHandlers` tanpa satu pun *closure* JS di dalam `GameState` (diterapkan pada *Glorfindel*, *Beravor*, *Faramir*, & *Feint*).
  3. **Snapshot Lapis 2 Murni (`ctx.l2`) & Virtual Engagement (`ctx.countEngagedEnemies`)**: Menghapus seluruh `Map` global dan *hardcode* ID kartu (`19`, `371`, `373`, dll.) dari `src/cards/`; aturan Lapis 3 kini membaca `ctx.l2(entity)` dan menghitung musuh terlibat fisik + virtual secara generik tanpa risiko siklus rekursi.
  4. **Pemeriksaan Pertemuan Berputar Resmi (`ENGAGEMENT_CHECK_LOOP`)**: Menarik musuh dengan `engagementCost` tertinggi satu per satu bergiliran antar pemain (lengkap dengan *tie-breaker prompt* bila seri) tanpa duplikasi tarikan musuh.
- **Implementasi Penuh 7 `FrameworkStepOp` Interaktif (`scheduler.ts` & `pipeline.ts`)**:
  - *Planning* (mainkan sekutu, perlengkapan + pemilihan sasaran, *side quest*, & event), *Quest* (pemilihan *Active Side Quest* `Willpower/Battle/Siege` + komitmen karakter per kursi), *Travel* (+ `travelCost`), *Optional Engage* (mendukung bonus *Halbarad*), serta *Combat* lengkap (*Deal Shadow Cards*, pembela **`Sentinel`** lintas kursi, pembukaan *Shadow* — termasuk konversi otomatis ke **Undefended** bila pembela gugur karena efek *Shadow* — dan serangan balik koperatif **`Ranged`** lintas kursi).

### `v1.4` · *Angmar Awakened Campaign Expansion* (`MEC108`) & Modular 4-Layer Headless Refactor
- **201 Kartu Baru (`#377–#577`) & 9 Skenario Epik (`sc = 5..13`)**: *Intruders in Chetwood* s.d. *The Dread Realm*, lengkap dengan *Time X*, *Orc Deck*, siklus *Daybreak/Nightfall*, *Capture X*, lokasi *Safe*, *Clue*, *Thaurdir* dua sisi, *Reanimated Dead*, & **Kampanye 9 Bab `angmar9`**.
- **Modular 4-Layer Headless Architecture (`client → cards → engine → content`)**: Pemisahan penuh dataset per ekspansi (`src/content/packs/`), mesin aturan 100% *headless* (`src/engine/`), *reusable ability builders* (`src/cards/dsl/abilities.ts`), *Pure View Mirror* (`src/client/`), serta penjaga otomatis `tests/architecture.guard.cjs`.

### `v1.5` · *The Fellowship of the Ring* Saga Expansion (`MEC109`)
- **175 Kartu Baru (`#578–#752`, Total 753 Kartu)** & **2 Dek Starter Resmi 50 Kartu** (*Stealth and Steadfastness* & *Wisdom and Wizardry*):
  - **7 Hero Baru**: *Frodo Baggins* (2 versi `Fellowship` *Ring-bearer*), *Sam Gamgee* (`Leadership`), *Merry* (`Tactics`), *Fatty Bolger* (`Spirit`), *Pippin* (`Lore`), dan *Gandalf* (`Neutral` — bermain dengan kartu teratas dek terbuka 1× per fase memakai ikon ke-4 bidang bekal!).
  - **19 Kartu Pemain Baru + *The One Ring (`#743`)***: *Bill the Pony*, *Galadriel* (Ally), *Hobbit Cloak*, *Boromir* (Ally), *Farmer Maggot*, *Dagger of Westernesse*, *Halfling Determination*, *Bilbo Baggins*, *Hobbit Pipe*, *Smoke Rings*, *Barliman Butterbur*, *Elrond* (Ally), *Elf-stone*, *Take No Notice*, *Gandalf's Staff*, *Wizard Pipe*, *Flame of Anor*, *Fellowship of the Ring*, & *Frodo's Intuition*.
- **Mekanik Inti Saga & 6 Skenario Novel (`sc = 14..19`)** (Solo & Kooperatif 2–4P):
  1. *A Shadow of the Past* (*Bag End* → *Bucklebury Ferry*, uji **`Hide X`** melawan *Black Riders*)
  2. *A Knife in the Dark* (*The Prancing Pony*, *Bill Ferny*, & kepungan *The Witch-king* + para *Nazgûl* di puncak *Weathertop*)
  3. *Flight to the Ford* (*An Evil Wound* & hitungan mundur **Nyawa Pembawa Cincin 15**, *Burden Deck*, *The Last Bridge*, & banjir *Ford of Bruinen*)
  4. *The Ring Goes South* (*The Council of Elrond*, badai salju *Redhorn Pass*, penyelamatan Frodo dari *Watcher in the Water*, & *Doors of Durin*)
  5. *Journey in the Dark* (Hitungan mundur *Doom, Doom, Doom* → ***The Balrog*** & pengorbanan pahlawan di *The Great Bridge* Khazad-dûm untuk menghapus `Indestructible`)
  6. *Breaking of the Fellowship* (*The Argonath*, **`Archery X`**, **`Toughness X`**, perpecahan rombongan ke Tahap 3 Amon Hen, *Frodo's Choice*, & *Parth Galen*)
- **Kampanye Saga 6 Bab (`fellowship6`)**: Bantuan & beban resmi (*Mr. Underhill*, *Gildor Inglorion*, 4 Gelar Permanen Bree, pertukaran hero bebas penalti & 4 Pusaka Rivendell *Sting/Mithril Shirt/Glamdring/Andúril*, beban Moria, & 4 Hadiah Galadriel), 6 atmosfer arena 3D Saga, serta 4 pencapaian baru di Hall of Fame.

### `v1.6` · *Dream-chaser Hero Expansion* (`MEC110`) ← **Versi Saat Ini**
- **75 Kartu Pemain Unik Baru (`#753–#827`, Total 828 Kartu)** & **2 Dek Starter Resmi 50 Kartu** (*Ruling Steward* & *Elf-friend*):
  - **8 Hero Baru**: *Denethor* (+2 bekal awal & distribusi bekal Gondor), *Elfhelm* (aura kavaleri bermount lintas bidang) (`Leadership`), *Na'asiyah* (Corsair petarung +2 ATK/+2 DEF), *Prince Imrahil* (sergapan sekutu sesifat di pertempuran) (`Tactics`), *Círdan the Shipwright* (tarik +1 & saring tangan tiap ronde), *Lanwyn* (`Ranged` penangkal *Surge*) (`Spirit`), *Argalad* (`Ranged` penekan ancaman musuh di staging), & *Galdor of the Havens* (*partial mulligan* & tarik 6 saat tangan kosong) (`Lore`).
  - **67 Kartu Pemain & Artefak Ikonik**: *Narya* (Cincin Api pembuka ikon Leadership & penyiap 2 sekutu), *Glorfindel* (Spirit Ally yang dapat dimainkan langsung dari buangan), *Strider* & *Vanish from Sight* (arketipe ≤ 2 pahlawan), *Prince of Dol Amroth* (Outlands 4 bidang), *Knight of the White Tower* / *Master Ironsmith* / *Linhir Sea-captain* (sinergi pembayaran 1 pahlawan tunggal), *Warden of the Havens* / *Mithlond Sea-watcher* / *Sailor of Lune* / *Veteran Sword-elf* (mesin *top-of-discard* Noldor Grey Havens), *Entangling Nets* + *Interrogation*, *Raiment of War* (2 slot Restricted), *The Houses of Healing*, *Justice Shall Be Done*, serta aksi grup kooperatif lintas pemain (*Ceorl*, *Eldahir*, *Azain Silverbeard*, *Déorwine*, *Súlien*, *Ioreth*, *Robin Smallburrow*, *Hold the Line*, *Tides of Fate*, *Arrows from the Trees*, *Heed the Dream*).

---

## Roadmap Pengembangan Selanjutnya (`v1.7` → `v2.5`)

Seluruh 15 buku aturan resmi dan daftar kartu `MEC101–MEC115` telah terklasifikasi di katalog ekspansi dan siap dikembangkan secara berurutan:

| Versi | Kode | Ekspansi / Fokus | Sorotan Fitur & Mekanik Utama | Status |
| :---: | :---: | :--- | :--- | :---: |
| **`v1.5`** | `MEC109` | **The Fellowship of the Ring (Saga 1)** | 6 skenario novel (*A Shadow of the Past* s.d. *Breaking of the Fellowship*), 7 Hero Hobbit/Fellowship/Gandalf, *The One Ring*, *Hide X*, *Archery X*, *Toughness X*, & Kampanye Saga 6 Bab | ✅ Terpasang |
| **`v1.6`** | `MEC110` | **Dream-chaser Hero Expansion** | 8 Hero baru (*Círdan*, *Denethor*, *Elfhelm*, *Na’asiyah*, *Prince Imrahil*, *Lanwyn*, *Argalad*, *Galdor*), *Narya*, *Glorfindel* Ally, & 2 Dek Starter (*Ruling Steward* & *Elf-friend*) | ✅ Terpasang |
| **`v1.7`** | `MEC111` | **Dream-chaser Campaign Expansion** | 9 skenario pelayaran samudra, *Ship-Objective*, navigasi *Sailing Tests*, & Kampanye 9 Bab | 🔨 Berikutnya |
| **`v1.8`** | `MEC112` | **The Two Towers (Saga 2)** | 6 skenario (*Helm’s Deep*, *Isengard*, *Shelob’s Lair*, dll.), Hero Ent/Rohan/Gondor, & lanjutan Kampanye Saga | 📋 Direncanakan |
| **`v1.9`** | `MEC113` | **The Return of the King (Saga 3)** | 6 skenario penutup (*Pelennor Fields*, *Mount Doom*, dll.), Hero legendaris, & penutupan Kampanye Trilogi Saga | 📋 Direncanakan |
| **`v2.0`** | `MEC114` | **Ered Mithrin Hero Expansion** | 8 Hero Dale/Woodmen/Beorning, kata kunci *Guarded (X)*, & 2 dek rekomendasi resmi | 📋 Direncanakan |
| **`v2.1`** | `MEC115` | **Ered Mithrin Campaign Expansion** | 9 skenario ekspedisi Pegunungan Kelabu melawan naga & gua kuno + Kampanye 9 Bab Wilderland | 📋 Direncanakan |
| **`v2.2+`** | *Visual* | **Ilustrasi Ekspansi & Arena 3D Baru** | Penambahan ilustrasi kartu `MEC102–MEC115` serta arena meja 3D bertema Angmar, Samudra Barat, Mordor, dan Ered Mithrin | 🎨 Berkelanjutan |

---

## Pengembangan Lokal & Pengujian

Jalankan dari direktori `lotr-lcg/` dengan Node.js modern (`npm install` memasang devDependencies `typescript` & `esbuild`):

```sh
npm run typecheck
npm run build
npm test
npm run dev
```

Buka `http://127.0.0.1:5197/`. Jalankan kembali `npm run build` setiap kali mengubah berkas sumber agar kompilator TypeScript `strict` mengecek tipe serta bundel offline `dist/LOTR-v1.0.html` dan aset web ikut terbarui.

### Struktur Modular (`client → cards → engine → content`)

Detail lengkap aturan lapisan dan cara menambahkan ekspansi baru ada di [ARCHITECTURE.md](ARCHITECTURE.md):

- `src/content/` — **Data Kartu & Skenario Terisolasi per Ekspansi**: `meta.json`, `packs/mec101.json` s.d. `mec110.json` (828 kartu, 20 skenario, 10 dek starter), `schema.ts`, & `loader.cjs`.
- `src/engine/` — **100% Headless Rules Engine (Nol Ketergantungan UI)**: `types.ts`, `state.ts`, `layers.ts`, `scheduler.ts`, `dsl.ts`, `pipeline/` (`resources`, `legality`, `triggers`, `mutations`, `runner`, `decisions`), serta `runtime/` (`deck-builder`, `shared-rules`, `solo-game`, `coop-game`).
- `src/cards/` — **Reusable Ability DSL & Skrip Ekspansi**: `dsl/abilities.ts`, `catalog.ts`, `helpers.ts`, `scenarios.ts`, `bridge.ts`, dan modul per-ekspansi (`mec101.ts` s.d. `mec110.ts`).
- `src/client/` — **Pure View Mirror (2D + 3D + Audio + Online)**:
  - `styles/` — 9 stylesheet berlapis (`base.css`, `stage3d.css`, dll.)
  - `views/` — Menu Utama (`hub.js`), Hall of Fame (`chronicle.js`), Manajer Ekspansi (`expansions.js`), ikon (`art.js`), & pintasan (`release.js`)
  - `table2d/` — Meja 2D Solo (`solo-view.js`), Meja 2D Kooperatif (`coop-view.js`), penasihat (`coach.js`), & adegan (`scenes.js`)
  - `table3d/` — Renderer Meja 3D Three.js modular (`config-and-state.js`, `textures.js`, `environment.js`, `board-sync.js`, `vfx-and-input.js`)
  - `audio/` & `live/` — Mixer 32 MP3 offline (`audio.js`) & klien Online Co-op (`online.js` ↔ `api/room.js`)
- `scripts/` — Perkakas build media & rute latihan (`pictures.cjs`, `audio.cjs`, `route.cjs`, `live.cjs`).
- `tests/` — Suite otomatis terstruktur + *Architecture & Headless Guard* (`architecture.guard.cjs`, `engine/`, `packs/`, `client/`, `fixtures/`).

### Rangkaian Pengujian Otomatis (22 Suite)

```sh
npm test                       # Menjalankan Architecture Guard + seluruh suite Headless Engine, Packs, & Client
npm run test:headless          # Khusus pengujian 100% Headless Engine + Ekspansi (tanpa UI)
npm run test:guard             # Memeriksa batas lapisan client -> cards -> engine -> content & kemurnian headless
node tests/engine/random.cjs 40
```

Proyek pribadi dengan materi kartu dan gambar yang disediakan untuk proyek ini. Lisensi font disimpan di `assets/fonts`.
