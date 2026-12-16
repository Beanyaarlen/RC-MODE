# Yoru Drive 2.5 · Mengatur sudut dan lebar drift

[Mainkan](<Yoru Drive.html>) · [Setelan keyboard](Kemudi.md) · [Karier dan kontrol](README.md)

## Mencoba di Dermaga Aoba

Pilih **Latihan drift**. Pakai model **A-Chassis**, kemudi **Responsif**, bantuan **Standar**, traksi **Adaptif**, dan preset **Jalanan** untuk R6 standar atau **Bawaan** untuk GT dan RS. Gerimis hanya mengubah tampilan. Aspal tetap basah.

- **Menentukan laju masuk.** W menggerakkan mobil. S mengerem dengan distribusi yang dipilih di garasi. Coba masuk dengan gigi dua pada 60–70 km/jam. Gunakan S hanya saat perlu mengurangi kecepatan.
- **Memulai selip.** Coba ketuk Spasi ketika mulai berbelok. Kamu juga bisa mengerem dahulu, melepas Spasi dan baru mengarahkan mobil. Gas, rem, arah dan rem tangan mengikuti lama penekanan masing-masing.
- **Mempersempit lintasan.** Tahan W dan A atau D bersama Spasi. Rem tangan mengurangi kecepatan sambil menggeser ekor mobil. Mobil masih butuh ruang sesuai kecepatan masuk.
- **Menyeimbangkan mobil.** Untuk drift kiri, lepas Spasi dan A. Jika ekor bergeser ke kanan, tekan D sebentar dan lepas saat mobil sejajar. Untuk drift kanan, lakukan kebalikannya. Saat A dan D saling bertumpuk, input terbaru mendapat prioritas kecuali pada profil Klasik.
- **Berganti sisi.** Jika ingin berpindah dari drift kiri ke kanan, pertahankan gas dan rem tangan sambil mengubah arah. Terus menahan arah berlawanan akan membawa mobil ke belokan berikutnya.
- **Mencoba lagi.** Tekan R untuk kembali ke titik awal. Tekan Esc lalu pilih mobil untuk memulai ulang latihan dengan GT, RS, atau R6 standar. Bensin dan keausan selama latihan terpisah dari karier.

Menu jeda menampilkan ringkasan terakhir setiap mobil. **Masuk** menunjukkan laju ketika rem tangan ditarik. **Selip maks.** mengukur sudut selip puncak, sementara **Arah laju** menunjukkan perubahan arah gerak sampai pengukuran berhenti. Data tersimpan selama tab terbuka dan dihapus ketika halaman dimuat ulang atau profil diimpor. Coba bandingkan dari laju masuk yang sama agar pengaruh setelan lebih jelas.

### Kapan bantuan otomatis bekerja

Koreksi otomatis membaca kecepatan menyamping mobil. Pada setelan awal, pengemudi harus sedang maju di atas 10 km/jam dengan input setir kurang dari 10%. Saat A atau D ditekan, koreksi otomatis ini nol. Bantuan drift tetap mengelola sudut roda depan dan tekanan rem belakang untuk mengikuti belokan. Persentase **Koreksi otomatis** terlihat ketika kemudi dilepas saat drift dan bantuan mulai mengoreksi.

Di **Pengaturan → A-Chassis**, coba turunkan **Kekuatan countersteer** untuk mengambil alih lebih banyak saat setir netral. Gunakan **Bantuan kemudi → Mati** jika ingin mematikan juga bantuan mengemudi lainnya. ABS dan kontrol traksi tetap bisa dipilih terpisah.

Pengujian berikut memakai W dan satu arah bersama Spasi selama 1,65 detik. Setelah itu hanya W yang dipertahankan. Waktu dihitung hingga selisih sudut bodi dan arah laju berada di bawah 3°. Hasil berasal dari [uji fisika](tests/a-chassis.test.mjs).

| Kecepatan sebelum mulai drift | Koreksi 0% | Koreksi 100% |
| --- | --- | --- |
| 70 km/jam | 0,84 dtk | 0,69 dtk |
| 90 km/jam | 1,10 dtk | 0,75 dtk |
| 110 km/jam | 1,41 dtk | 0,79 dtk |

## Lebar putar dan sudut selip

Tekan **Y** pada Street PC atau **G** pada Touge untuk melihat telemetri. Pada peta latihan, garis biru muda merekam delapan detik terakhir, panah biru muda mengikuti arah laju dan tanda merah muda mengikuti bodi. Titik kuning menandai posisi saat rem tangan mulai ditarik ketika mobil maju setidaknya 15 km/jam.

Ketika arah laju berbalik 180°, peta menampilkan lebar putaran selama lima detik. Angka ini mengukur jarak menyamping pusat mobil dari garis masuk. Sisakan ruang tambahan untuk bodi. Benturan, putaran tak terkendali, laju terlalu rendah atau terlalu lama kembali lurus membatalkan pengukuran.

Pengukuran di bawah memakai gigi dua, laju masuk 70 km/jam, gas penuh serta arah dan rem tangan yang ditahan. Setelan pabrik digunakan untuk tiap preset. Jam dan lebar putar dihitung dari gerakan mobil pada 360 langkah per detik.

| Model dan preset | Selip puncak | Waktu putar | Lebar putar | Laju saat selesai |
| --- | --- | --- | --- | --- |
| 2.2 · Jalanan | 22,8° | 5,59 dtk | 59,6 m | 57,3 km/jam |
| 2.3 · Jalanan | 41,5° | 4,48 dtk | 36,5 m | 37,8 km/jam |
| 2.4 · Jalanan | 41,3° | 4,19 dtk | 33,3 m | 37,7 km/jam |
| 2.5 · R6 Jalanan | 41,3° | 4,17 dtk | 33,2 m | 37,6 km/jam |
| 2.5 · R6 Drift | 49,1° | 4,39 dtk | 33,4 m | 35,0 km/jam |
| 2.5 · GT Bawaan | 35,2° | 4,06 dtk | 33,4 m | 40,8 km/jam |
| 2.5 · RS Bawaan | 46,1° | 4,03 dtk | 30,3 m | 35,0 km/jam |

Untuk putar balik yang rapat, coba **RS Bawaan**. Dalam [uji putar balik yang sama](tests/editions.test.mjs) mobil ini memerlukan lebar sekitar 3,2 m lebih sedikit daripada GT. Perbedaan ini dihitung dari angka sebelum pembulatan.

Pilih **Garasi → Performa → Drift** untuk meluncur dengan bodi lebih menyamping. **Jalanan** menyelesaikan putaran sedikit lebih cepat pada pengujian ini. Penggeser **Sudut kemudi** menentukan batas mekanis roda depan. Sudut bodi bisa lebih besar karena momentum dan gaya ban. Suhu, kondisi ban serta pilihan gigi juga mengubah hasil.

## Putar balik di Haru Pass

Buka **Balapan → Uji waktu → Haru Pass**. Setelah belokan kiri pertama, dekati gerbang ketiga di gigi dua. Tikungan panjang berputar ke kanan. Coba mulai dengan D dan Spasi, pertahankan W sesuai kebutuhan, lalu lepas Spasi saat bagian belakang sudah menyamping. Beri waktu agar mobil kembali stabil sebelum menambah kemudi kanan menjelang gerbang kelima.

Pada [uji Haru](tests/haru.test.mjs), 20 variasi durasi input pada A-Chassis 2.5 melewati lima gerbang tanpa benturan. Salah satu percobaan menghasilkan drift 2,625 detik dan 1.200 PT. Di percobaan terpisah yang menggunakan cengkeraman penuh tanpa drift, mobil menyelesaikan seluruh 11 gerbang dalam 40,578 detik.

## Jika satu tombol tidak terbaca

Buka **Pengaturan → Kemudi** dan uji ketiga tombol. Jika salah satu lampu padam, coba klik kiri di area mengemudi untuk rem tangan, gunakan tombol panah atau ubah pemetaan di **Tombol**. Jika mobil kehilangan tenaga di tengah putaran dengan transmisi manual, perhatikan rpm dan pilih gigi yang lebih rendah sesuai kecepatan. Pilih profil **Cepat** dengan K bila ingin respons tombol yang lebih cepat.

## Jalur saat gas, arah dan rem tangan ditahan

Tabel mengukur perpindahan lateral dan perubahan arah kecepatan tepat satu detik setelah input penuh. Simulasi ini memakai model A-Chassis, preset Jalanan dan ban awal. Pengujian dari diam hingga 200 km/jam dilakukan di ruang simulasi tanpa dinding. Kebutuhan ruang di jalan kota tetap bergantung pada kecepatan.

| Kecepatan awal | Pergeseran lateral | Perubahan arah laju |
| --- | --- | --- |
| 20 km/jam | 2,80 m | 68,3° |
| 40 km/jam | 4,07 m | 53,8° |
| 60 km/jam | 4,46 m | 39,0° |
| 70 km/jam | 4,47 m | 32,0° |
| 80 km/jam | 4,33 m | 26,0° |
| 100 km/jam | 3,84 m | 18,6° |
| 120 km/jam | 3,71 m | 14,8° |
| 160 km/jam | 3,59 m | 10,6° |
| 200 km/jam | 3,23 m | 7,6° |

## Pengujian

- `npm test` menjalankan fisika, input keyboard, progres dan penyelesaian rute.
- `npm run test:cars` memeriksa pemilihan mobil, hasil latihan, kontrol Touge, mundur otomatis dan pergantian arah dengan keyboard.
- `npm run test:chassis` mencoba pengaturan, belok kiri dan kanan di Akari, koreksi arah dan putaran penuh dari halaman uji offline.
- `npm run test:cadence` mengulang input di enam kecepatan tampilan. `npm run drift` menampilkan pengukuran rem kaki, rem tangan dan balas setir di persimpangan.
- [Catatan sistem](Sistem.md) menjelaskan bagian A-Chassis, model ban dan penyesuaian untuk Kaze R6. [Panduan kemudi](Kemudi.md) membahas semua penggeser.
