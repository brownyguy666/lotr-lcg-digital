# The Lord of the Rings · v1.0
## Yang berubah menuju v1.0

### Menang dan kalah

Dialog hasil menampilkan alasan, ronde, ancaman dan pilihan berikutnya. Setelah menutup dialog solo, tekan **Lihat hasil** di bawah atau bilah hasil di atas untuk membukanya lagi. Dari riwayat tekan **Kembali ke hasil permainan**. Dalam mode solo, kehilangan pahlawan terakhir mengakhiri permainan sekalipun masih ada sekutu di meja atau ancaman belum mencapai 50. Dalam mode kooperatif, pemain lain yang belum tereliminasi bisa melanjutkan misi.

### Menemukan simpanan

Buka **Simpan / Muat** pada browser dan alamat yang dipakai sebelumnya. Server pengembangan memakai port 5197 seperti v0.8.1. Berkas offline, port lain dan profil browser lain dapat memakai penyimpanan yang berbeda. Simpanan lama berisi urutan pilihan yang dimainkan ulang untuk memulihkan keadaan. Riwayat teks yang disalin dari layar saja tidak memuat seluruh pilihan dan susunan dek.

Slot latihan 1, 2, 3 dan 4 pemain terpisah dari permainan biasa. Latihan yang diteruskan dalam mode bebas tetap di slot latihan. Memulai latihan baru dengan jumlah pemain yang sama menggantikan latihan sebelumnya. Gunakan **Simpan salinan** untuk mempertahankan beberapa titik kembali. Layar pergantian pemain kembali terkunci saat permainan kooperatif dimuat.

### Meja 3D (Three.js) dan kamera

Permainan kini menampilkan meja kayu 3D interaktif dengan pencahayaan khusus tiap skenario (*Mirkwood*, *Anduin*, dan *Dol Guldur*), koin bekal fisik, kristal luka, batu kemajuan, pemutar ancaman mekanis, serta kipas kartu tangan 3D.

- **Sudut kamera**: Gunakan bilah kapsul di kiri atas meja untuk memilih sudut **Meja**, **Dekat**, atau **Atas**.
- **Geser dan zoom**: Seret area kosong meja untuk menggeser pandangan, gulir roda tetikus untuk memperbesar/memperkecil, dan klik ganda area kosong meja untuk memulihkan posisi kamera.
- **Interaksi kartu 3D**: Arahkan kursor ke kartu 3D untuk mengangkat kartu dan melihat ringkasan, klik kiri untuk memilih/memainkan kartu, atau klik kanan untuk membuka dialog inspeksi lengkap.
- **Beralih 3D / 2D**: Tekan tombol ikon kubus di bilah atas (atau tombol **2D** pada bilah kamera, maupun opsi **Meja 3D (Three.js)** di **Pengaturan**) kapan saja untuk berpindah seketika antara meja 3D dan tampilan baris kartu 2D klasik. Pada mode kooperatif bergantian, kartu tangan tetap disembunyikan sepenuhnya saat layar terkunci.

### Kartu dan keyboard

Tanda ◆ menandai kartu yang bisa dipilih. Centang menandai pilihan aktif. Panah ↑ dan ↓ menunjukkan perubahan dari nilai cetak. Geser barisan kartu di layar kecil atau gunakan tombol panah di tepinya. Tekan **Pengaturan → Keyboard** untuk daftar pintasan.

| Tombol | Fungsi |
|---|---|
| Tab dan Shift + Tab | Berpindah antar kontrol |
| Enter atau Spasi | Mengaktifkan pilihan |
| H | Menuju kartu pertama di tangan |
| ← atau → | Berpindah kartu dalam satu baris |
| Home atau End | Menuju awal atau akhir baris |
| I | Membaca kartu yang disorot tanpa memainkannya |
| A | Menuju pilihan aksi giliran |
| R atau M | Membuka riwayat atau menu permainan |
| Esc | Melewati efek aktif atau menutup dialog |
| ? | Membuka bantuan keyboard |

Untuk bermain sendiri, pilih **Latihan satu ronde → Latihan solo**. Tekan **A** lalu **Enter** untuk mengikuti petunjuk. Setelah 25 langkah kamu memasuki ronde 2 dengan ancaman 30, kemajuan 2/8 dan Old Forest Road aktif.

## Latihan kooperatif satu ronde di Mirkwood

Di menu utama, pilih **Latihan satu ronde** lalu **Latihan 3 pemain** atau **Latihan 4 pemain**. Untuk pertama kali, coba bertiga. Ikuti tombol emas bertuliskan **Ikuti**. Bila memilih aksi berbeda, kamu bisa kembali ke petunjuk atau meninggalkan panduan untuk bermain bebas. Latihan memakai urutan kartu yang tetap di mode Mudah. Permainan biasa memakai kocokan baru.

### Kapan harus menyerahkan perangkat?

- **Saat tulisan Giliran Pemain muncul**, serahkan perangkat ke nomor yang disebutkan. Setelah menerima perangkat, barulah pemain itu menekan **Buka tangan saya**. Hero dan kartu di meja terlihat bersama. Kartu tangan hanya terlihat untuk pemain yang sedang mengambil keputusan.
- **Saat layar tetap di meja**, pemain saat ini masih punya pilihan. Bisa jadi ia perlu membayar bekal, menentukan sasaran atau mengonfirmasi pilihannya.
- **Saat giliran tiba-tiba kembali ke rekan**, biasanya ada respons atau bantuan. Pemain yang diminta memutuskan sendiri. Sesudahnya permainan melanjutkan serangan atau fase sebelumnya. Bendera menandai pemain pertama, bukan orang yang harus selalu memegang perangkat.
- Bila perlu berhenti, gunakan ikon mata untuk menutup tangan. Lewat di satu kesempatan tidak berarti melewati seluruh ronde.

### Kenali tim

| Pemain | Hero | Tugas dalam latihan |
| --- | --- | --- |
| P1 | Aragorn, Théodred, Éowyn | Beri kemajuan awal, pimpin misi, siapkan Sentinel |
| P2 | Beravor, Denethor, Legolas | Beri kartu ke P3 dan bantu tembakan |
| P3 | Gimli, Thalin, Eleanor | Hadapi Forest Spider dan mulai serangan balik |
| P4 | Glóin, Dúnhere, Glorfindel | Tambah 3 tekad lewat Glorfindel dalam latihan berempat |

### Dari tangan awal sampai ronde selesai

**Awal.** Semua pemain bergiliran menyimpan enam kartu. Di luar latihan kalian boleh menukar seluruh tangan sekali. Bekal tambahan mode Mudah sudah terlihat di pojok kartu hero.

1. **Bekal.** Game memberi satu bekal lagi kepada tiap hero dan satu kartu kepada tiap pemain. Saat Persiapan dimulai, tiap hero memegang dua bekal dan setiap pemain memegang tujuh kartu.
2. **Persiapan.** P1 memainkan Snowbourn Scout. Gunakan pembayaran otomatis dan beri 1 kemajuan pada Old Forest Road. P2 melelahkan Beravor dan memilih P3. P3 kini memiliki sembilan kartu. Jangan lelahkan Legolas atau Gimli.
3. **Misi.** P1 mengirim Éowyn, Théodred dan Aragorn. Berikan bekal Théodred kepada Aragorn lalu bayar satu untuk menyiapkan Aragorn. Ia masih ikut misi. P2 mengirim Denethor. P3 mengirim Thalin dan Eleanor. P4, bila ada, mengirim Glorfindel. Tekan Setujui hasil pada giliran masing-masing.
4. **Perjalanan.** P1 memilih Old Forest Road yang sudah punya 1/3 kemajuan. Dalam latihan berempat ada dua kartu dengan nama sama. Ikuti tombol emas agar kartu yang benar terpilih. Siapkan Éowyn dan lewati Strength of Will jika ditawarkan.
5. **Pertemuan.** P1 dan P2 lewat. P3 mengambil Forest Spider. Kekuatan serang musuh naik dari 2 ke 3 karena baru menghadapi pemain.
6. **Pertempuran.** Saat P3 diminta menunjuk pembela, pilih Lewati. P1 lalu membela dengan Sentinel milik Aragorn. Pertahanan 2 menahan dua dari tiga serangan. Aragorn menerima 1 luka dan menyisakan 4 nyawa. Bila ditawari Swift Strike, lewatkan. Pada kesempatan menyerang sendiri, P2 juga lewat. P3 memilih Forest Spider lalu mengonfirmasi Gimli. P2 menerima tawaran Ranged dan mengirim Legolas. Gabungan serangan 2 + 3 dikurangi 1 pertahanan menghasilkan 4 luka. Musuh kalah. Gunakan respons Legolas untuk menambah 2 kemajuan sehingga Old Forest Road selesai.
7. **Pemulihan.** Semua karakter siap lagi. Setiap ancaman naik satu. Berikan perangkat pada P2 dan buka ringkasan. Pilih Lanjut ke ronde 2 untuk bermain bebas.

| Hasil latihan | Bertiga | Berempat |
| --- | --- | --- |
| Tekad tim dikurangi ancaman area | 10 − 9 | 13 − 10 |
| Kemajuan misi | 1/8 | 3/8 |
| Ancaman P1, P2, P3, P4 | 30, 28, 28 | 30, 28, 28, 30 |
| Pemain pertama berikutnya | P2 | P2 |

### Animasi dan suara

Pilih **Pengaturan → Uji efek** untuk melihat Aragorn bertahan, Gimli dan Legolas menyerang bersama, pemulihan luka dan perjalanan ke Old Forest Road. Pratinjau ini tidak memakai simpananmu. Suara utama, efek suara dan musik bisa diatur terpisah. Jika Animasi dimatikan atau perangkat meminta pengurangan gerak, hasil adegan muncul sebagai panel statis.

Saat bertempur, baca angka pedang dikurangi angka perisai. Jika pertahanan lebih tinggi, hasilnya 0 luka. Dalam latihan, Forest Spider menyerang dengan kekuatan 3. Aragorn membela dengan pertahanan 2 dan menerima 1 luka. Saat serangan balasan, total serangan Gimli dan Legolas adalah 5. Pertahanan laba-laba 1, jadi 4 luka mengalahkannya.

Klik panel untuk melewatinya. Gunakan ikon panah melingkar **Putar ulang efek terakhir** di meja untuk melihat adegan lagi. Aksi dan biaya kartu tidak diulang. Jika beberapa efek terjadi sekaligus, panel mengutamakan hasil pertempuran dan pergantian tahap. Buka riwayat untuk memeriksa rincian lainnya.

### Bingkai kartu

Koin di kiri atas hero menunjukkan bekal saat bermain. Di tampilan pemilihan hero, ikon mata pada detail menunjukkan ancaman awal. Bintang berarti tekad, pedang berarti serangan, perisai berarti pertahanan dan hati berarti sisa nyawa. Panah hijau ke atas menandai kenaikan dari nilai cetak. Panah merah ke bawah menandai penurunan. Potret redup dengan label Lelah menunjukkan karakter belum siap. Bingkai bercahaya menandai pilihan yang tersedia, dan warna emas menuntunmu selama latihan. Buka detail kartu untuk memeriksa teks efek dan perubahan angka. Di tengah pemilihan sasaran, klik kanan pada kartu untuk membaca tanpa memilih.

### Menu dan penyimpanan

- **Mulai Permainan** membuka mode solo dan meja untuk dua hingga empat pemain. Tekan nama pemain untuk mengatur hero serta dek. Tekan hero rekan saat memilih pengganti untuk bertukar sebelum permainan dimulai.
- **Simpan / Muat** menyatukan sesi solo, kooperatif, dan kampanye pada versi ini. Pilihan tersimpan otomatis. Di tengah permainan buka ikon menu dan pilih **Simpan salinan** untuk membuat titik kembali. Muat dari alamat dan browser yang sama. Simpanan v0.7.1, versi server dan berkas offline berada di penyimpanan terpisah.
- **Pengaturan** menyediakan suara, musik instrumental, volume, animasi, kontras tinggi, dan kartu besar untuk kooperatif. Musik bawaan dimatikan. Browser memerlukan interaksi untuk memulai audio.
- **Keluar** mengakhiri sesi layar. Jika browser membatasi penutupan tab, muncul layar perpisahan dan tab dapat ditutup manual.

### Ilustrasi berikutnya

Kirim gambar saja, tanpa angka atau bingkai. Format yang langsung cocok adalah JPG vertikal 2:3 seperti hero, dengan fokus utama di bagian tengah atas. Daftar assets/illustrations/index.csv mencantumkan nomor, judul, dan nama berkas. Contohnya 016.jpg untuk Snowbourn Scout. Kartu yang belum memiliki gambar tetap memakai lambang jenisnya. Pengembang dapat menaruh JPG bernomor di assets/illustrations lalu menjalankan node build.cjs dari folder utama proyek untuk menyematkannya ke HTML. Berkas HTML yang sudah dibagikan tidak membaca folder gambar secara otomatis.
