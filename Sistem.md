# Yoru Drive 2.5 · Catatan sistem

[Mainkan](<Yoru Drive.html>) · [Panduan tombol dan aktivitas](README.md) · [Kemudi](Kemudi.md) · [Drift](Drift.md)

## Acuan dan batas versi

Yoru Drive adalah game pemain tunggal untuk browser PC. Kaze R6, Kota Aoba, rute, lawan, tampilan dan suara sintetis dibuat untuk proyek ini. Versi 2.5 mengadaptasi sebagian kode sumber terbuka [A-Chassis 1.7.2](https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts). Panel kontrol yang diamati di Midnight Racing: Tokyo memuat tulisan A-Chassis 1.5P. Tulisan itu tidak memastikan kode atau setelan yang dipakai setiap kendaraan. Yoru Drive tidak menyertakan kode milik devGem. Lihat [kredit lengkap](README.md#kredit) untuk sumber aset dan pustaka.

Pemetaan keyboard dan beberapa kategori aktivitas versi terdahulu mengacu pada konfigurasi lokal CarX Street di folder GAME ASSET. Data tersebut tidak cukup untuk memastikan rumus fisika di dalam program. Yoru Drive memakai rute, harga, aturan dan kalibrasi sendiri. Berkas instalasi dari game acuan tidak disertakan.

| Data yang diperiksa | Penerapan pada versi ini |
| --- | --- |
| Pemetaan keyboard di `resources.assets` | Pemisahan Shift dan Ctrl kiri/kanan, tombol numpad, lampu, peta, dan interaksi. E/Q/Z menjadi alternatif praktis di browser. |
| `steering_assistants` | Respons analog pada input digital, pilihan Standar, Ringan dan Mati, serta pilihan Stabil dari Yoru. Gas dan rem kaki dapat saling menumpuk dengan tekanan rem kaki disesuaikan. |
| `fuels`, `consumable_wheel_tires`, `wheel_tires_autoreplace_settings` | Dua kelas bensin, pemilihan ban per gandar, keausan, dan penggantian otomatis opsional saat kondisi ban tersisa 20%. |
| `driving_achievements`, `driving_points_counters`, `driving_quality_levels` | Poin drift, pindah arah, zona, tandem, kecepatan, menyalip, reaksi start dan ketepatan pergantian gigi. |
| `race_difficulties_multipliers` | Hadiah dasar untuk acara dengan lawan disesuaikan dengan tingkat Santai, Normal atau Sulit. |
| Kategori pengiriman, bisnis, klub, properti dan koleksi | Enam rute kurir, tiga klub, tiga properti tambahan, pendapatan bengkel, delapan stempel dan aktivitas Jelajah kota. |

Semua progres ditangani lokal. Tidak ada akun, server, transaksi uang asli, multipemain daring atau klasemen global. Mobil lalu lintas tetap menjadi latar dan lawan memakai variasi Kaze R6. Pengaturan permainan dapat diubah tanpa membuka folder acuan.

## Adaptasi A-Chassis

[Drive.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Drive.luau#L669-L755) dan [A-Chassis Tune.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/A-Chassis%20Tune.luau) menjadi acuan untuk pedal, setir, koreksi saat meluncur, diferensial, ABS dan kontrol traksi. [Simulated.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Plugins/Tires/Simulated.luau) menjadi acuan respons suhu ban. [Adaptasi JavaScript](src/a-chassis.js) memakai [MPL 2.0](licenses/MPL-2.0.txt). Kode yang dapat diedit juga bisa diunduh secara offline di **Pengaturan → Grafis & suara → Tentang game dan lisensi → Unduh kode adaptasi A-Chassis**.

- **Setir dan pedal.** Gerakan per 1/60 detik dikonversi ke langkah simulasi 1/360 detik. Gas naik 0,05 dan turun 0,20 per 1/60 detik, sementara rem kaki naik 0,10 dan turun 0,20. Laju dasar setir keyboard Kaze R6 adalah 0,155 untuk berbelok dan 0,31 untuk kembali. Laju akhir memperhitungkan kecepatan mobil, profil dan jarak ke sasaran. Faktor penghalusan adalah `min(1, |target − setir| ^ (1 / SteerSmoothing))`. Tambahan respons saat masuk tikungan biasa berkurang dari 105 sampai 135 km/jam.
- **Koreksi menyamping.** Dengan setelan awal, bantuan bekerja saat mobil maju lebih dari 10 km/jam (`CSSpeedThresh`) dan input setir di bawah 10% (`CSSteerThresh`). Permintaan koreksi memakai `(v_samping / 0,28) / kmh × (CSAmt / 100)`, dibatasi antara −1 dan 1. Pembagi 0,28 mengubah m/s menjadi stud per detik mengikuti skala acuan. Tombol A atau D memberikan input penuh sehingga permintaan koreksi otomatis langsung nol. Bantuan untuk menjaga jalur drift diatur terpisah. Lihat [panduan penggeser](Kemudi.md#mengatur-a-chassis).
- **Ban.** [Model Pacejka ringkas](src/pacejka.js) memakai `D sin(C atan(z − E (z − atan(z))))`, dengan `z = B × selip`. Rasio selip dan sudut selip yang sudah diskalakan menentukan beban gabungan. Dua kurva berbagi batas gaya berbentuk elips pada setiap roda. Saat meluncur dengan sudut besar, gaya samping juga mengikuti kecepatan titik kontak. Koefisien disetel untuk permainan dan bukan hasil pengukuran ban nyata.
- **Bagian khusus browser.** [Initialize.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Initialize.luau) membuat sambungan fisik pada kendaraan Roblox dan [CustomEngine.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/CustomEngine.luau) menyediakan cara untuk mengganti logika mesin. Di sini [simulasi Kaze R6](src/physics.js) menangani mesin, transmisi, kopling, gerak bodi dan kontak empat ban. Keduanya tidak dipindahkan secara utuh.

## Mesin dan suspensi 2.5

[Drive.luau bagian Auto dan Engine](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Drive.luau#L797-L1108) menjadi acuan untuk perpindahan otomatis, respons gas dan pembentukan torsi. [Initialize.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Initialize.luau#L250-L281) menjadi acuan untuk pengaturan peredam, pegas, serta batang stabilisator depan dan belakang.

- **Mesin.** Kurva torsi Kaze R6 standar mencapai 345 Nm di 4.600 rpm pada tekanan turbo penuh, dengan bensin reguler dan kondisi mesin baik. Tekanan turbo mengikuti bukaan gas dan putaran mesin secara bertahap. Pembatas memutus gas pada 7.650 rpm dan melepaskannya di bawah 7.450 rpm. Pilihan inersia roda gila mengubah kecepatan putaran naik dan turun.
- **Transmisi.** Dalam mode Manual dengan kopling otomatis maupun Otomatis, perpindahan antargigi maju pada transmisi standar memerlukan 164 milidetik saat naik dan 110 milidetik saat turun. Pengaturan gas saat turun gigi membantu menyesuaikan putaran mesin dengan kecepatan roda. Mode Manual + kopling menyerahkan pengaturan pedal kopling dan gas kepada pengemudi.
- **Mundur otomatis.** Saat opsi ini aktif pada transmisi otomatis, menahan rem saat sudah berhenti sekitar 0,28 detik memilih gigi mundur. Menahan gas saat bergerak mundur menghentikan mobil sebelum memilih gigi satu. Rem tangan, kopling, atau menekan kedua pedal bersamaan menghalangi perpindahan ini.
- **Suspensi.** [Simulasi bodi](src/suspension.js) menghitung gerak naik turun, kemiringan kiri dan kanan saat berbelok serta anggukan saat mengerem. Beban ban, redaman dan perubahan sudut camber dihitung per roda. Gaya yang dihasilkan memengaruhi traksi dan posisi bodi. Ban tetap bersentuhan dengan permukaan jalan datar dalam model ini.
- **Dyno.** [Panel Dyno](src/dyno.js) memakai kurva torsi mesin yang sama pada gas penuh dengan tekanan turbo yang sudah stabil, tanpa nitro. Setiap pilihan gigi memperlihatkan kecepatan teoritis tanpa selip dan rpm setelah naik gigi. Laju aktual juga dipengaruhi hambatan, grip dan perpindahan beban.

## Tiga varian Kaze R6

Ketiganya adalah mobil berpenggerak belakang dengan jarak sumbu roda 2,60 m. Kalibrasi di [variants.js](src/variants.js) dibuat khusus untuk Yoru Drive. Pengamatan dua perjalanan di Roblox dipakai sebagai petunjuk kualitatif, terutama selisih putaran mesin pada kecepatan hampir sama. Rute, kemiringan jalan dan input pemain berbeda. Angka di bawah berasal dari simulasi Yoru Drive.

| Parameter pabrik | R6 | R6 GT | R6 RS |
| --- | --- | --- | --- |
| Massa | 1.290 kg | 1.380 kg | 1.180 kg |
| Momen inersia saat berputar, kg·m² | 1.980 | 2.260 | 1.640 |
| Torsi puncak | 345 Nm | 421 Nm | 359 Nm |
| Rasio final | 4,10 | 3,50 | 3,70 |
| Rasio gigi empat | 1,180 | 0,948 | 1,010 |
| Batas sudut kemudi | 37° | 35° | 47° |
| Kunci diferensial saat akselerasi | 52% | 40% | 76% |
| Ambang naik gigi otomatis pada gas penuh | 7.110 rpm | 6.200 rpm | 5.830 rpm |

[Garasi](src/garage.js) menyimpan bentuk bodi yang dipilih, warna, pelek, spoiler, tiga slot setelan, kondisi mesin, bensin, nitro, jenis dan kondisi ban, serta pilihan komponen per mobil. Kredit, pembelian komponen, profil tombol dan progres karier berlaku bersama. Proses impor memeriksa mobil aktif dan mobil yang diparkir. Profil lama memulai dengan R6 standar. [Pengujian GT dan RS](tests/editions.test.mjs) mencakup pergantian mobil, pemuatan ulang dan perubahan arah saat rem tangan ditahan.

## Respons kendaraan

- **Waktu simulasi** berjalan dengan langkah tetap 1/360 detik. Saat menerima penekanan atau pelepasan tombol, game menyelesaikan gerakan sebelumnya sampai waktu kejadian itu. Ketukan singkat di antara dua gambar tetap terhitung. Game membatasi langkah susulan setelah jeda panjang dan menjeda saat jendela kehilangan fokus.
- **Kemudi** bergerak bertahap saat kamu menekan A atau D. Kecepatan mobil ikut menentukan respons setir. Perubahan arah melewati titik tengah lebih cepat. Ketika dua tombol bertumpuk, arah terbaru menang kecuali pada profil Klasik. Mode Responsif, Cepat, Halus dan Kustom punya kecepatan masuk, kembali dan ganti arah masing-masing.
- **Kaze R6 standar** dengan setelan Jalanan memakai penggerak belakang, massa awal 1.290 kg, jarak sumbu roda 2,60 m, enam gigi maju dan pembatas sekitar 7.650 rpm. Kopling, torsi mesin, putaran empat roda, diferensial, perpindahan beban serta batas gabungan gaya pengereman, propulsi dan belok memengaruhi jalur. Saat ban depan banyak dipakai untuk mengerem, kemampuan mengubah arah ikut terbatas.
- **Rem kaki dan rem tangan** bekerja terpisah. S mengerem menurut pembagian gaya depan dan belakang. W mengatur gas. Saat W dan S ditahan penuh bersamaan, faktor awal tekanan rem kaki adalah 0,62. Pada belokan dengan bantuan, tekanan dapat dibatasi lebih lanjut sesuai beban roda. Spasi atau klik kiri menerapkan rem ke kedua roda belakang.
- **A-Chassis dan model 2.1 hingga 2.3** mengatur tekanan rem belakang dan penyaluran torsi secara terpisah. Setelah penguncian awal, kontrol melihat selip ban, laju putar bodi dan perintah kemudi. Jika gas terbuka, kopling dapat menyalurkan tenaga lagi saat tekanan rem dikurangi. Saat gas dilepas, mobil bisa berhenti penuh dengan Spasi. Pilih model **2.0** untuk memakai perilaku lama, termasuk putusnya tenaga selama Spasi ditahan.
- **Model 2.3 dan A-Chassis** mempertahankan gaya lateral ketika ban meluncur pada sudut besar. Besarnya bergantung pada laju titik kontak. Gaya memanjang dan menyamping tetap berbagi batas gaya ban yang sama. Pada rem tangan yang terus ditahan, bantuan mengatur tekanan rem, kopling dan gas untuk menjaga rotasi. Saat setir dibalas dengan rem tangan dilepas, bantuan membantu meredam putaran agar ban kembali menggelinding searah.
- **Gigi dan sudut** ikut memengaruhi putaran. Gigi satu membatasi putaran mesin lebih awal selama bantuan rem tangan bekerja. Pada rasio tinggi dan laju rendah sasaran selip berkurang agar roda tetap bisa menarik. Transmisi otomatis boleh turun gigi setelah roda belakang kembali berputar saat drift. Pengguna manual mengatur gigi sendiri.
- **Peta latihan** mengambil posisi pada 15 Hz dan menyimpan delapan detik terakhir. [Pengukur putaran](src/practice.js) menghitung perubahan arah vektor kecepatan pada 360 Hz. Saat mobil berbalik, jarak menyamping diukur dari posisi awal rem tangan dalam koordinat arah masuk. Saat latihan dijeda, menu menyajikan ringkasan per mobil untuk tab itu. Ringkasan ini tidak menyimpan urutan tombol dan tidak disertakan dalam profil.
- **Kontrol traksi dan ABS.** Pada A-Chassis, koreksi traksi mengikuti selisih kecepatan roda terhadap jalan mulai 10 km/jam dan bertambah selama 10 km/jam berikutnya. Saat baru melaju, rasio selip belakang di atas 0,10 juga memicu koreksi. Kontrol traksi Adaptif mengurangi intervensi saat pengemudi memulai drift. ABS mengurangi tekanan rem kaki berdasarkan selisih kecepatan 3–11 km/jam per roda. Rem tangan tetap dikendalikan terpisah.
- **Sudut roda saat mulai gas** dibatasi secara bertahap sekitar 14–18° dalam mode Standar dengan bantuan tikungan. Ketika pengemudi membalas setir, perintah keyboard melintasi titik tengah lebih cepat. Koreksi tambahan mengikuti laju putaran bodi dan menghilang ketika arah putaran berbalik. Batas mekanis untuk parkir dan drift tetap mengikuti setelan garasi.
- **Ban** membangun gaya pada selip yang lebih kecil saat menggelinding. Pengaruh ini berkurang ketika roda meluncur. Penilaian drift dan kamera memperhitungkan selip di gandar belakang agar belokan pelan tidak memicu skor. Bunyi decit, bekas ban dan keausan memperhitungkan selisih kecepatan permukaan roda setelah gaya ban diterapkan.
- **Bantuan tikungan** memperkirakan sudut roda yang masih menghasilkan gaya menyamping. Saat masuk drift, bantuan drift mengambil alih secara bertahap dan menyesuaikan perintah berdasarkan gaya ban serta putaran bodi. Koreksi balik dengan rem tangan dilepas membantu meluruskan mobil. Ketika rem tangan tetap ditarik, menahan kemudi berlawanan membantu memindahkan selip ke sisi lain. Setelah rem tangan dilepas, setir kembali ke tengah, bodi stabil dan ban belakang kembali mencengkeram, belokan berikutnya memakai bantuan tikungan biasa. Kamu tetap bisa menarik Spasi lebih dulu untuk memulai drift baru.
- **Bantuan Kaze R6** di [road-control.js](src/road-control.js) menggunakan pergerakan roda dan bodi untuk mengatur tekanan rem belakang, kopling dan sudut kemudi. Memilih model lama di **Pengaturan → Berkendara** mengembalikan perilaku model itu. Empat penggeser A-Chassis hanya dipakai pada model A-Chassis.
- **Tanpa bantuan kemudi**, pilihan Mati menonaktifkan koreksi kemudi dan pedal untuk tikungan dan drift. Kontrol traksi dan ABS punya pilihan sendiri. Stik analog mengikuti kurva dan zona mati yang bisa disetel.
- **Batas model** mencakup penyederhanaan fisika mengemudi untuk game. Kontak ban, suhu, cuaca, benturan, perpindahan bobot dan kerja suspensi memakai pendekatan yang disederhanakan. Jalan tetap basah saat efek gerimis dimatikan. Kondisi mesin memengaruhi torsi, sementara kerusakan bodi permanen tidak disimulasikan.

## Jalan dan waktu tempuh

Panjang garis tengah jalan Aoba mencapai 14,24 km. Sudut dalam simpang kota memakai lengkung dengan ukuran 13, 16 atau 18 m sesuai ruasnya. Geometri marka, jalur GPS, posisi kamera dan batas benturan mengacu pada peta Aoba.

**Haru Pass** menghubungkan Hibiki dengan Bay Loop. Rute uji waktunya sepanjang 893 m dengan 11 gerbang dan target emas 47 detik. Bagian masuk dan keluar tikungan berubah kelengkungannya secara bertahap. Belokan kiri 90° disusul putar balik ke kanan 180°, tikungan S dan lengkung menuju jalan lingkar. Tiga uji waktu lama tetap menjadi syarat di Akari Works agar progres klub tersimpan tetap berlaku.

Posisi, arah hadap, dan penggunaan rem mobil bayangan direkam setiap 0,1 detik. Lampu rem dan titik merah pada minimap menandai kapan pengemudi rekaman memakai rem. Rekaman lama tetap bisa diputar tanpa indikator pengereman. Rekaman awal Haru Pass berasal dari [jadwal input keyboard](tests/haru.mjs) yang dijalankan saat pembuatan HTML. Selama permainan, mobil pemain hanya menerima input pengemudi.

## Perawatan dan ekonomi

| Bagian | Pengaruh |
| --- | --- |
| Bensin | Tangki 44 L. Reguler berharga 6 CR/L. Oktan tinggi berharga 12 CR/L, memberi tambahan torsi 4,5% dan menaikkan konsumsi 8%. Konsumsi mengikuti gas, rpm, kecepatan dan nitro. Bensin habis mematikan mesin. |
| Nitro | Tabung awal setara 6 detik pada aliran penuh. Setiap tahap menambah 2 detik. Tahan Shift kiri pada Street PC atau Shift kanan pada Touge sambil memberi gas dalam gigi maju. Aliran mengikuti kecepatan dan traksi. Injeksi berhenti saat mengerem, menginjak kopling, atau menarik rem tangan. |
| Ban | Jalanan untuk dasar, Enduro untuk umur pakai, Sport untuk grip, Drift untuk memudahkan selip belakang. Suhu dihitung per roda. Keausan tersimpan per gandar. Jarak, selip dan panas mempercepat keausan. Grip menurun saat sisa kondisi di bawah 38% atau suhu terlalu tinggi. |
| Komponen | ECU, turbo, transmisi, kopling, rem, tabung nitro, pendingin, dan pengurangan bobot. Setiap kelompok memiliki dua tahap. Transmisi tahap 2 membuka gigi ketujuh. |
| Setelan | Tiga slot per mobil menyimpan parameter performa dan sasis. Komponen, jenis ban dan persediaan mengikuti mobil. Tekanan, camber, distribusi kekakuan, pegas, redaman, tinggi, sudut setir, rasio dan penguncian diferensial dapat diubah. |
| Properti | Loteng Nishi 2.400 CR, Gudang Aoba 3.700 CR dengan diskon ban 20%, Bengkel Hibiki 4.600 CR dengan pendapatan 85 CR/km. Pilih titik awal lewat Karier → Properti. |

Latihan drift memakai persediaan terpisah. Pengantaran kendaraan juga memakai mobil dengan bensin dan kondisi terpisah, lalu mengembalikan mobil pribadi saat misi berakhir. Pengiriman barang memakai mobil pribadi. Penghematan waktu dan kondisi kiriman menambah pembayaran. Saat balapan atau pengiriman berjalan, perjalanan cepat terkunci.

## Skor, acara, dan progres

- **Poin drift** bergantung pada kecepatan, sudut dan durasi. Mulai pada kecepatan minimal 22 km/jam dan sudut 10–64°. Rangkaian aman setelah sekitar 1,2 detik lurus. Sudut berlebihan, berputar mundur, atau benturan keras memutus poin sementara. Saat jelajah, setiap 22 PT yang disimpan menghasilkan 1 CR, dibulatkan ke bawah per rangkaian.
- **Kualitas drift** naik selama selip stabil pada sudut 15–55° dan turun saat keluar rentang. Acara Drift 90 detik memberi tambahan 280 PT untuk perpindahan arah terkendali. Di Lintasan Delapan, skor acara hanya bertambah saat melewati zona aktif sambil meluncur. Transisi yang terjaga menambah nilai zona. Melewati zona dalam keadaan lurus membuka target berikutnya tanpa poin.
- **Tandem** memakai pemandu nonkontak yang dikemudikan oleh input fisika. Ia berganti arah berdasarkan jalur dan waktu. Poin mempertimbangkan jarak, keselarasan arah, kualitas selip dan posisi pemain sewaktu kedua mobil meluncur. Mendekati sekitar 6 m meningkatkan nilai.
- **Balapan lokal** menggunakan pengemudi simulasi dengan batas kecepatan sesuai kurva lintasan. Mereka mengendalikan gas, rem dan kemudi, bisa bersenggolan, dan tetap berjalan saat pemain memulihkan posisi. Hadiah dasar lawan dikalikan 1, 1,6 atau 2 sesuai tingkat kesulitan. Menang pertama kali dan balapan bersih menambah hadiah.
- **Progres** tersimpan per profil. Lima hasil terbaik dicatat untuk setiap acara, berdasarkan waktu terpendek atau skor tertinggi. Uji waktu menyimpan jejak rekor untuk mobil bayangan. Tantangan harian mengikuti tanggal lokal komputer. Hadiah klub dan pencapaian dibayar satu kali.

## Hasil pengujian

Angka di bawah adalah hasil simulasi terkontrol di dalam game. Waktu tombol dipilih untuk pengujian. Hasil setiap pemain bergantung pada kecepatan masuk, jarak, durasi kemudi dan kondisi ban.

| Uji | Hasil |
| --- | --- |
| W dari diam selama 4 detik di gigi satu | Jarak selip roda belakang 1,15 m dan laju akhir 64,49 km/jam. |
| W dan A atau D dari diam selama 4 detik | Jarak selip 0,21 m dan laju akhir 26,4 km/jam. Belokan biasa tidak memicu poin drift. |
| Ganti arah dengan W ditahan pada 70 km/jam | Arah laju beralih 2° ke sisi baru dalam 253 ms pada A-Chassis 2.5 dan 283 ms pada 2.3. Dari posisi lurus, A-Chassis mencapai perubahan 2° dalam 158 ms. [Hasil menurut kecepatan](Kemudi.md#start-dan-perpindahan-arah) |
| Haru Pass dengan WASD dan satu kali naik gigi | Emas dalam 40,578 detik, 11 gerbang, tanpa benturan. Rekor dan waktu pengereman terbaca kembali setelah halaman dimuat ulang. |
| W dan A/D dengan Spasi tetap ditahan | Sebanyak 162 uji di ruang terbuka mencakup 27 laju awal dari diam hingga 200 km/jam, tiga mobil, serta transmisi Manual dan Otomatis. Dari 70 km/jam, pusat R6 standar berpindah 4,47 m ke samping dan arah laju berubah 32° dalam satu detik. |
| Putar 180° dari 70 km/jam | Kaze R6 standar mencapai selip 41,3° dengan lebar 33,2 m dalam 4,17 detik. GT mencapai 35,2° dan lebar 33,4 m. RS mencapai 46,1° dan lebar 30,3 m. [Rincian dan metode](Drift.md#lebar-putar-dan-sudut-selip) |
| Belok 90° di kota | Seluruh 34 belokan A-Chassis selesai tanpa benturan. Uji mencakup 18 belokan dengan gas dan rem tangan ditahan serta 16 belokan dengan rem kaki dan rem tangan terpisah atau bertumpuk. |
| Ketukan Spasi singkat di antara gambar | Ketukan 50 ms dan koreksi A ke D yang bertumpuk tetap mencapai simulasi. |
| 56 manuver pada interval 10, 24, 30, 60, 90 dan 144 Hz | 336 pengulangan melalui input keyboard, termasuk 132 dengan A-Chassis 2.5. Perubahan interval simulasi tidak mengubah skor untuk manuver yang sama. |
| Pengiriman dengan lalu lintas | Keenam rute selesai sebelum batas waktu tanpa kontak pada uji pengemudi simulasi. |
| Lintasan Delapan | Dua putaran utuh dan tiga zona tambahan. Sebanyak 14 dari 19 zona dilewati sambil drift, menghasilkan 8.329 PT tanpa benturan. |
| Pembukaan offline | HTML rilis dijalankan di Chrome dan Edge dengan masukan keyboard dan mouse. Pemeriksaan mencakup layar utama, berkendara, kamera, drift, uji waktu, kontrol, peta dan pemuatan ulang. |
| Menu PC | 45 tampilan pada tujuh ukuran layar, mulai 800 × 600 hingga 2560 × 1080. |

## Struktur kode

| Modul | Tanggung jawab |
| --- | --- |
| `src/controls.js`, `src/commands.js`, `src/app.js` | Input keyboard, gamepad, pengaturan tombol, waktu kejadian, navigasi layar |
| `src/a-chassis.js`, `src/pacejka.js` | Input, bantuan countersteer, diferensial, kontrol traksi, ABS, suhu dan kurva gaya ban |
| `src/physics.js`, `src/steering.js`, `src/road-control.js`, `src/chassis.js` | Dinamika mobil, bantuan pengemudi, komponen, ban, suhu dan konsumsi |
| `src/variants.js`, `src/garage.js`, `src/dyno.js`, `src/suspension.js` | Varian mobil, profil garasi, pengukuran mesin dan suspensi dinamis |
| `src/session.js`, `src/racing.js`, `src/traffic.js` | Alur sesi, drift, lawan lokal, latihan, lalu lintas |
| `src/city.js`, `src/navigation.js`, `src/world.js`, `map.mjs` | Jaringan jalan, jalur GPS, layanan dan aktivitas |
| `src/career.js`, `src/save.js` | Ekonomi, target, properti, rekor, profil dan validasi impor |
| `src/vehicle.js`, `src/render.js`, `src/effects.js`, `src/district.js` | Model Kaze R6, kamera, bahan, pencahayaan, efek dan gedung |
| `src/screens.js`, `src/panels.js`, `src/map-view.js`, `src/hud.js` | Menu, peta, pengaturan dan instrumen |
| `src/sound.js`, `src/radio.js` | Audio sintetis mesin, transmisi, hujan, ban dan musik |
| `tests/`, `build.mjs` | Pengujian, perekaman, pembuatan berkas mandiri |

Untuk membangun ulang dari sumber, lihat [perintah pengembangan](README.md#untuk-pengembang).
