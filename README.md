# Yoru Drive 2.5 · Aoba City

## Main bareng di Wi-Fi

Host menjalankan **Yoru Wi-Fi → Main Bareng.cmd** dan membagikan tautan **Untuk teman**. Semua pemain bisa memilih mobil, menjelajah, mencatat waktu drift tandem dan balapan bersama. Buka **Esc** untuk melihat peta atau mengundang teman. Semua pemain menekan **Enter** bila sudah siap balap. Tersedia dua sampai empat slot termasuk host.

Baca **[Panduan Wi-Fi dan GitHub Pages](Wi-Fi.md)** untuk langkah lengkap. Jika memakai arsip kode sumber, jalankan `npm ci` lalu `npm run package:wifi` untuk membuat folder siap main serta dua berkas yang bisa diunggah ke GitHub Pages.

## Mode solo

Buka **Yoru Drive.html** di Chrome atau Edge pada PC dengan WebGL 2 aktif. Seluruh kota, mobil, tekstur, huruf, dan suara bawaan ada di dalam satu berkas. Sesudah berkas tersedia di komputer, kamu bisa bermain tanpa internet atau instalasi tambahan.

Jika tab lama masih terbuka, tekan **Ctrl + R**. Cari **AOBA CITY / 2.5** di kiri atas. Di layar utama tekan **Enter** untuk langsung berkendara atau pilih **Latihan drift**. Klik ikon roda gigi untuk membuka **Pengaturan**, dan klik indikator level untuk membuka **Karier**. **Esc** menjeda permainan. Saat jendela kehilangan fokus, game menjeda sendiri.

## Mencoba GT biru dan RS kuning

Buka **Garasi → Mobil**. Ketiga mobil bisa dipakai langsung. Pilihan tersimpan otomatis. Angka berikut memakai setelan pabrik tanpa peningkatan komponen, dengan ban Jalanan dan bensin reguler.

| Mobil | Karakter saat dikendarai | Massa | Sudut roda maksimum | Gigi 4 pada 5.000 rpm |
| --- | --- | --- | --- | --- |
| Kaze R6 | Gigi pendek, seimbang di dalam kota | 1.290 kg | 37° | 124 km/jam |
| Kaze R6 GT · biru | Gigi panjang, ekor lebih stabil saat menikung cepat | 1.380 kg | 35° | 181 km/jam |
| Kaze R6 RS · kuning | Cepat melintang, lebih mudah berputar di tempat sempit | 1.180 kg | 47° | 160 km/jam |

Pilih **Uji drift**. Masuk ke gigi dua dan coba berbelok dari sekitar 70 km/jam. Tekan **Esc**, lalu pilih nama mobil untuk mengulang dari posisi yang sama. Menu jeda menampilkan kecepatan saat mulai menarik rem tangan, selip maksimum, serta perubahan arah laju tiap mobil. Angka ini bertahan sampai halaman dimuat ulang atau profil lain diimpor. Lihat [contoh hasil putar balik](Drift.md#lebar-putar-dan-sudut-selip).

**Garasi → Dyno** memperlihatkan torsi, tenaga, tekanan turbo, laju per gigi tanpa selip, dan putaran setelah naik gigi. Penggeser simulasi rpm hanya menggerakkan penunjuk. Mengubah rasio gigi atau rasio final langsung mengubah mobil. Buka **Sasis → Mesin** untuk menyetel inersia roda gila, titik gigit kopling dan gas saat turun gigi. Di **Sasis → Suspensi** redaman depan dan belakang dapat diatur terpisah.

## Kemudi dan drift di 2.5

Model bawaan **A-Chassis** memadukan adaptasi JavaScript dari [A-Chassis 1.7.2](https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts) dengan kurva gaya ban Pacejka yang disetel untuk Kaze R6. Kota Aoba, transmisi enam percepatan, kegiatan kota, dan kontrol WASD tetap tersedia. Lihat [catatan sistem](Sistem.md) untuk pembagian kode dan batas simulasi.

### Mulai di Dermaga Aoba

1. Pilih **Latihan drift**. Bensin dan ban latihan terpisah dari persediaan karier. Pakai setelan **Jalanan** pada Kaze R6 atau **Bawaan** pada GT dan RS, gigi dua dan kecepatan sekitar 60–70 km/jam.
2. **W** memberi gas, **S** mengerem, **A** dan **D** mengatur kemudi. Gunakan S sesuai kebutuhan untuk menentukan kecepatan masuk. **Spasi** mengerem roda belakang. Ketuk sebentar untuk memulai selip, atau tahan sambil memberi gas dan berbelok untuk membuat putaran lebih rapat. Setiap tombol bekerja sendiri.
3. **Untuk keluar dari drift kiri**, lepas Spasi dan A. Biarkan kemudi mengoreksi arah atau tekan D sebentar untuk mengimbangi bagian belakang yang bergeser ke kanan. Lepas D ketika mobil kembali sejajar dengan arah geraknya. Untuk beralih ke drift kanan, tetap tarik rem tangan dan arahkan mobil ke kanan.
4. Tekan **Y** pada Street PC atau **G** pada Touge untuk melihat sudut roda, selip, suhu dan beban ban, torsi, turbo, serta koreksi otomatis. Tekan **R** untuk kembali mencoba. Pada peta latihan, tanda merah muda mengikuti bodi, sedangkan panah biru muda mengikuti arah laju. Jika mobil berbalik 180°, lebar putar muncul selama lima detik.
5. Di **Balapan → Uji waktu → Haru Pass**, coba putar balik kanan antara gerbang 3 dan 5. Seluruh rute mencakup 11 gerbang sepanjang 893 m. Waktu emasnya 47 detik.

Dalam uji putar balik dari 70 km/jam di gigi dua, Kaze R6 standar menyelesaikan putaran dalam **4,17 detik** dengan lebar **33,2 m**. Selip puncaknya **41,3°**. GT memerlukan **33,4 m** dan RS **30,3 m** pada pengujian yang sama. Kondisi ban, pilihan gigi, kecepatan masuk dan setelan mobil memengaruhi hasil. Lihat [panduan drift](Drift.md) dan [panduan kemudi](Kemudi.md).

### Mengatur respons

- **Pengaturan → Berkendara → Model kendaraan** memilih A-Chassis 2.5 atau model lama 2.4, 2.3, 2.2, 2.1 dan 2.0.
- **Pengaturan → A-Chassis** mengatur kekuatan countersteer, batas input setir, kecepatan minimum dan respons setir. Coba A atau D pada contoh selip di menu. **Pulihkan A-Chassis** hanya mengembalikan keempat nilai.
- **Pengaturan → Kemudi** memperlihatkan tombol yang diterima. Bila W, A/D dan Spasi tidak semuanya menyala, coba klik kiri di area berkendara untuk rem tangan atau ganti tombol di tab **Tombol**. Tekan **K** saat berkendara untuk mengganti profil. Ketika A dan D bertumpuk, arah yang terakhir ditekan mendapat prioritas kecuali pada profil Klasik.
- **Pulihkan kemudi** memilih A-Chassis, profil Responsif, bantuan Standar, traksi Adaptif dan kedua bantuan keyboard. Transmisi, pemetaan tombol, komponen, tampilan dan progres tetap tersimpan.
- **Garasi → Performa → Sudut kemudi** mengatur batas mekanis. Preset **Drift** memberi ruang lebih besar untuk membalas setir pada sudut tinggi.

Poin drift mulai terkumpul pada 22 km/jam dan selip 10°. Pertahankan selip lebih dari 0,32 detik, lalu luruskan sekitar 1,2 detik agar poin tersimpan. Benturan keras atau putaran berlebihan dapat menghapus poin sementara.

## Pemetaan Touge

Buka **Pengaturan → Tombol → Touge**. W dan S mengatur gas dan rem, A dan D mengatur kemudi, Spasi menarik rem tangan. Gunakan **E/Q** untuk naik dan turun gigi, **Shift kiri** untuk kopling, **M** untuk transmisi, **T** untuk traksi, **Y** untuk ABS, **G** untuk telemetri, **Tab** untuk peta dan **Shift kanan** untuk nitro. R tetap memulihkan posisi. Tekan F1 untuk melihat pemetaan aktif.

Di **Pengaturan → Berkendara**, pilih **Otomatis** untuk membuka sakelar **Mundur otomatis**. Jika aktif, tahan **S** sampai mobil berhenti, lalu tahan sekitar 0,28 detik lagi tanpa rem tangan untuk mundur. Tahan **W** untuk mengerem dan kembali maju. Dalam mode manual atau jika opsi mati, tekan X saat berhenti untuk berganti arah.

## Pemetaan Street PC

Tekan **F1** untuk melihat tombol yang berlaku saat ini. Buka **Pengaturan → Tombol** untuk menukar fungsi atau memilih pemetaan **Touge** maupun **Yoru 1.2**. Perubahan pemetaan utama dapat menggantikan pintasan tambahan.

| Fungsi | Tombol bawaan | Alternatif |
| --- | --- | --- |
| Gas, rem kaki | W, S | ↑, ↓ |
| Belok kiri, kanan | A, D | ←, → |
| Rem tangan | Spasi | Tahan klik kiri di area mengemudi |
| Kopling | Ctrl kiri | **Z** |
| Naik, turun gigi | Shift kanan, Ctrl kanan | **E, Q** |
| Netral, ganti maju atau mundur saat berhenti | N, X | Num 0, Num . untuk mundur |
| Pilih gigi langsung dalam mode manual | Num 1–6 | Num 7 dengan transmisi tahap 2 |
| Nitro, gas separuh | Shift kiri, F | Tahan bersama W |
| Transmisi, starter mesin | G, I | |
| Kontrol traksi, ABS, profil kemudi | T, F2, K | |
| Peta, interaksi di lokasi | M, Enter | Tab, Num Enter |
| Pilih rute saat peta terbuka | X | Klik tombol Rute |
| Pulihkan posisi | R | |
| Kamera, lihat belakang | C, tahan V | Seret dengan klik kanan untuk melihat sekitar |
| Lampu depan, hazard, klakson | L, J, H | |
| Tampilan instrumen, telemetri ban | O, Y | |
| Lalu lintas saat jelajah, radio, foto | U, B, P | |
| Jeda, panduan, layar penuh | Esc, F1, F11 | Ikon di layar |

**Untuk bermain di browser, gunakan Z sebagai kopling dan E/Q untuk pindah gigi.** Ctrl + W bisa menutup tab. Posisi kiri dan kanan tombol Shift serta Ctrl dibaca terpisah. Gunakan Num Lock jika diperlukan.

- **Manual** memakai kopling otomatis. Mulai dari gigi 1 lalu naikkan gigi sendiri. **Manual + kopling** mulai dari netral. Tahan Z, masukkan gigi 1 dengan E, lalu lepas kopling sambil memberi gas. Jika mesin mati, tahan Z dan tekan I. **Otomatis** memindahkan gigi maju sendiri.
- **Gamepad standar** memakai stik kiri untuk kemudi, RT/LT untuk gas dan rem, A untuk rem tangan, X untuk kopling, RB/LB untuk naik dan turun gigi, B untuk nitro, Y untuk kamera, serta View dan Menu untuk peta dan jeda. Tekan D-pad atas untuk interaksi, bawah untuk pemulihan, kiri untuk mundur, dan kanan untuk starter. Menu dapat dinavigasi dengan mouse atau keyboard.
- **Bantuan kemudi** tersedia dalam pilihan Standar, Ringan, Mati, dan Stabil. Pengaturan ABS dan kontrol traksi terpisah. Stabil membatasi selip lebih kuat. Di mode Mati kamu perlu mengoreksi arah dan mengatur pedal sendiri.

## Kota, bengkel, dan karier

**Peta Aoba** memuat 14,24 km jalan. Tekan M, pilih kategori dan tujuan, lalu tekan X. Kamu juga bisa mengeklik jalan untuk menandai titik sendiri. Gunakan roda mouse untuk memperbesar peta dan seret untuk menggesernya. GPS memperbarui petunjuk jika kamu keluar jalur. Tab **Pindah** menyediakan enam titik perjalanan cepat di luar balapan dan pengiriman.

- **SPBU dan garasi**. Berhenti dekat ikon lalu tekan Enter. Di empat SPBU kamu dapat mengisi bensin dan nitro, memperbaiki mesin, atau mengganti ban depan dan belakang secara terpisah. Aktifkan penggantian otomatis jika ingin membeli pasangan ban saat kondisinya tersisa 20% dan kredit mencukupi. Saat bensin kurang dari 1 L, buka peta untuk meminta 3 L reguler gratis.
- **Bengkel**. Garasi memiliki tiga setelan dasar, delapan kelompok komponen dengan dua tahap, tiga slot per mobil, serta pilihan cat, pelek dan spoiler. Sesuaikan tekanan ban, rem, diferensial, suspensi, sudut roda dan rasio gigi. Kredit dan komponen yang dibeli berlaku untuk semua mobil. Tiap mobil menyimpan komponen terpasang, cat, pelek, spoiler, setelan, bensin, nitro, kondisi mesin, serta jenis dan keausan ban sendiri.
- **Kurir**. Pilih satu dari empat pengiriman barang atau dua pengantaran mobil. Berhenti dekat lokasi pengambilan dan tekan Enter. Ikuti GPS lalu berhenti dalam radius 15 meter dari tujuan sebelum waktu habis. Benturan dan pemulihan posisi mengurangi kondisi kiriman. Mobil titipan punya persediaan sendiri. Pembatalan tersedia dari peta.
- **Jelajah kota**. Lewati tiga radar kecepatan, temukan delapan stempel dan salip lalu lintas tanpa menyenggol. Kredit dan XP juga diperoleh dari drift, perpindahan gigi tepat waktu, perjalanan bersih, dan tantangan harian.
- **Karier**. Pantau tiga klub, 12 pencapaian, lima tantangan harian, peringkat lokal dan properti. Garasi Chuo sudah dimiliki. Loteng Nishi memberi titik awal kedua, Gudang Aoba memberi diskon ban, dan Bengkel Hibiki memberi pendapatan berdasarkan jarak tempuh. Ambil pendapatan dari panel properti.

## 12 acara

| Kelompok | Acara dan tujuan |
| --- | --- |
| Uji waktu | Sprint Akari, Lingkar Teluk, Nishi Run dan Haru Pass. Lewati gerbang berurutan. Kejar mobil bayangan lalu pecahkan rekor sendiri. |
| Teknik | Drift 90 detik memberi poin dari selip bebas. Slalom Aoba memakai gerbang sempit. Di Lintasan Delapan, drift melewati zona aktif dalam waktu 75 detik. |
| Tandem Aoba | Ikuti mobil merah selama 60 detik. Coba setelan Drift dan gigi 2. Awali belokan kiri sekitar 56 km/jam. Poin bertambah ketika kedua mobil meluncur searah pada jarak kira-kira 3–27 m. Mobil pemandu tidak bertabrakan dengan pemain. |
| Lawan lokal | Menangi Kaigan 402 untuk membuka Sirkuit Hibiki dua putaran. Menangi Tantangan Nishi dan sirkuit untuk membuka Mahkota Teluk. Tersedia tingkat Santai, Normal dan Sulit. |

R memulihkan mobil dengan penalti 3 detik setelah start acara. Dalam balapan dengan lawan, mereka tetap berjalan saat kamu menunggu. Saat berlatih kamu bebas mengulang. Poin balapan tandem dan zona mengikuti syarat khusus acara tersebut.

## Penyimpanan, foto, dan suara

Profil, kredit, setelan, dan rekor disimpan di penyimpanan lokal browser. Buka **Karier → Profil → Ekspor profil** untuk membuat cadangan JSON. Gunakan **Impor profil** lalu konfirmasikan untuk memulihkannya. Profil lama dari versi 1.2 hingga 2.4 yang terbaca di lokasi yang sama memakai Kaze R6 awal dan mempertahankan setelan serta rekor yang sesuai. Model bawaan 2.4 dan Street versi 2.3 beralih sekali ke A-Chassis 2.5. Pilihan model lama tetap bisa disimpan melalui **Pengaturan → Berkendara**. Rekaman lama tanpa data rem masih menampilkan lintasan mobil bayangan. Sebaiknya ekspor sebelum mengganti browser, memindahkan atau mengganti nama HTML, atau membersihkan data browser. Penyimpanan halaman lokal bisa berbeda menurut browser dan lokasi berkas. Balapan maupun pengiriman yang sedang berlangsung dimulai ulang setelah halaman dimuat ulang.

Tekan **P** untuk menjeda waktu dan memotret. Seret kamera, gulir untuk mengubah jarak, atur sudut pandang, lalu simpan PNG. Dengan **B** kamu bisa memilih dua radio instrumental bawaan. Lewat **Pengaturan → Grafis & suara**, pilih lagu lokal untuk sesi saat itu. Lagu tidak disertakan dalam ekspor profil.

Jika gambar tersendat, coba **Grafis & suara → Rendah**, matikan gerimis atau aktifkan **Kurangi gerakan**. Aspal tetap basah. Untuk rincian model kendaraan, ekonomi, dan batas implementasi, lihat [Catatan sistem](Sistem.md).

## Kredit

Kota, mobil, rute, papan neon, suara sintetis, dan antarmuka dirancang untuk Yoru Drive. Aset berikut disertakan secara lokal.

- [A-Chassis 1.7.2](https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts) oleh para kontributor A-Chassis. [Kode adaptasi JavaScript](src/a-chassis.js) disertakan di bawah [MPL 2.0](licenses/MPL-2.0.txt). Salinan yang dapat diedit tersedia langsung dari **Pengaturan → Grafis & suara → Tentang game dan lisensi → Unduh kode adaptasi A-Chassis**.
- [Asphalt 02](https://polyhaven.com/a/asphalt_02) oleh Rob Tuytel, Poly Haven, CC0. Tekstur warna dan normal aspal.
- [Concrete](https://polyhaven.com/a/concrete) oleh Rob Tuytel, Poly Haven, CC0. Tekstur beton.
- [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) oleh Greg Zaal, Poly Haven, CC0. Lingkungan HDR untuk pantulan pada bodi mobil.
- Three.js menggunakan lisensi MIT. Barlow Condensed, Rajdhani, Plus Jakarta Sans dan Noto Sans JP menggunakan SIL Open Font License. Teks lisensi disertakan di [licenses/THIRD-PARTY.txt](licenses/THIRD-PARTY.txt) dan **Pengaturan → Grafis & suara → Tentang game dan lisensi**.

## Untuk pengembang

Bagian ini hanya diperlukan jika ingin mengubah kode sumber. Gunakan Node.js dan npm di folder hasil ekstraksi. Pengembangan dan pengujian dilakukan dengan Node.js 26. Pemasangan dependensi pengembangan pertama memerlukan koneksi ke registry npm.

```sh
npm ci
npm test
npm run build
```

Hasil build adalah **Yoru Drive.html**. Berkas `src/index.html` merupakan templat. Proses build menyatukan kode dengan esbuild, membentuk batas jalan di `map.mjs`, merekam mobil bayangan memakai `tests/drive.mjs` dan `tests/haru.mjs`, lalu menyematkan aset dan lisensi.

| Perintah | Tujuan |
| --- | --- |
| `npm run build:wifi` | Buat folder siap main dan server Wi-Fi lokal |
| `npm run package:wifi` | Buat paket host, folder GitHub Pages dan arsip sumber |
| `npm run wifi` | Jalankan host setelah membuat paket |
| `npm run test:wifi` | Uji server lokal, dua browser, empat slot dan dua rute |
| `npm run test:wifi:release` | Uji unduhan Pages, isi ZIP, server hasil ekstraksi dan kontrol browser pada rilis |
| `npm test` | Uji mekanika, lintasan, lalu lintas, kelas drift, tantangan dan kamera |
| `npm run corners` | Bandingkan respons masuk tikungan di enam skenario |
| `npm run drift` | Ukur arah gerak dan selip di empat kecepatan untuk kiri dan kanan |
| `npm run test:cars` | Coba pemilihan mobil, slot terpisah, pemetaan Touge, mundur otomatis dan perbandingan di latihan |
| `npm run test:dynamics` | Periksa dyno, penyetelan mesin, perpindahan gigi, redaman dan telemetri |
| `npm run test:chassis` | Coba kontrol A-Chassis, simpan profil, periksa unduhan kode MPL dan ukur dua tikungan serta putar balik |
| `npm run smoke` | Jalankan skenario browser offline dengan Chrome |
| `npm run test:street` | Periksa kontrol fisik, peta, foto, garasi, pengiriman, profil, progres dan acara |
| `npm run test:grip` | Periksa 20 jalan, traksi, mobil bayangan, drift dan waktu Haru Pass |
| `npm run test:hand` | Uji tombol fisik, klik kiri, perpindahan arah, jeda dan pilihan model lama |
| `npm run test:cadence` | Ulangi 56 manuver pada enam laju gambar, total 336 pengujian |
| `npm run test:layout` | Periksa 45 tampilan pada tujuh ukuran layar PC |
| `npm run test:release` | Bangun dan jalankan HTML rilis melalui keyboard dan mouse di Chrome serta Edge |
| `node tests/shots.mjs home practice map` | Simpan tangkapan layar sesudah menjalankan `npm run smoke` |

Skrip browser memakai Playwright Core dengan browser desktop yang sudah tersedia. Data uji di `qa/` dibuat ulang saat diperlukan. Versi rilis berjalan dengan putaran animasi browser biasa dan tidak menampilkan antarmuka pengujian internal.
