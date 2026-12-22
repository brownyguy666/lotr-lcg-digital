# The Lord of the Rings · The Card Game · v0.9

Prototipe privat berbahasa Indonesia untuk 1–4 pemain di satu perangkat. Tersedia mode solo, kooperatif bergantian, tiga skenario, kampanye, penyusun dek, dan latihan satu ronde.

## Mulai

Unduh [HTML siap main](dist/LOTR-v0.9.html) dan buka di browser. Gambar, font, logika, dan efek audio sudah disematkan. Gunakan **Pengaturan → Uji efek** untuk pratinjau, atau ikuti [panduan latihan](PANDUAN.md). Data permainan tersimpan di browser pada alamat yang dipakai. Mengganti port atau membuka berkas HTML lain dapat membuat simpanan lama tidak terlihat.

## Uji rilis v0.9

Dialog menang dan kalah ditampilkan sebelum penataan baris kartu solo. Bilah hasil tetap terlihat saat dialog ditutup. Navigasi keyboard, label statistik, penanda perubahan dan pemisahan slot latihan ada di `release.js` dan `release.css`. Lihat [panduan](PANDUAN.md) untuk pintasan dan cara membuka simpanan v0.8.1.

## Pengembangan

Jalankan dari direktori proyek dengan Node.js modern. Tidak memerlukan paket tambahan.

```sh
node build.cjs
node live.cjs
```

Buka [server lokal](http://127.0.0.1:5197/). Jalankan kembali perintah build setelah mengubah sumber, lalu muat ulang halaman.

- `engine.js` menjalankan aturan dan mengirim hasil aksi ke tampilan. `cards.json` memuat data kartu.
- `ui.js`, `table.js` dan `hub.js` menangani permainan solo, kooperatif, dan menu.
- `scenes.js` dan `scenes.css` mengatur adegan, putar ulang, dan sintesis suara Web Audio. Efek memakai salinan informasi publik selama satu aksi. Menarik kartu hanya mengirim jumlahnya.
- `assets/heroes` memuat potret. Tambahkan ilustrasi lain sesuai [daftar berkas](assets/illustrations/index.csv).

## Pengujian setelah build

```sh
node check.cjs
node test8.cjs
node test9.cjs
node test-scenes.cjs
node test-ui.cjs 2
node test-ui.cjs 3
node test-ui.cjs 4
node random.cjs 40
```

Pengujian meliputi aturan, urutan aksi, privasi tangan, simpan dan muat, perpindahan ronde, adegan dan kampanye. Periksa juga animasi serta keluaran suara di browser dengan **Uji efek**.

Proyek pribadi dengan materi kartu dan gambar yang disediakan untuk proyek ini. Lisensi font disimpan di `assets/fonts`.
