# Yoru Drive 2.5 · Kemudi WASD

[Mainkan](<Yoru Drive.html>) · [Aktivitas dan tombol](README.md) · [Latihan drift](Drift.md) · [Catatan sistem](Sistem.md)

## Setelan yang disarankan

Mulai dengan **A-Chassis**, profil **Responsif**, bantuan **Standar** dan traksi **Adaptif**. Di **Garasi → Mobil**, pilih GT untuk tikungan cepat atau RS untuk drift di tikungan sempit. Awali dengan **Bawaan** pada keduanya, atau **Jalanan** pada Kaze R6 standar. Bila setelan sebelumnya terbawa, buka **Esc → Pengaturan → Kemudi → Pulihkan kemudi**. Pemetaan tombol, transmisi, komponen dan karier tetap tersimpan.

Coba **Pengaturan → Kemudi**. Tahan W, A dan Spasi. Periksa apakah ketiga indikator menyala. Tekan D sebelum melepas A untuk menguji pergantian arah. Kecuali pada profil Klasik, arah terbaru mendapat prioritas. Jika sebuah tombol tidak terbaca saat tombol lainnya ditahan, gunakan klik kiri sebagai rem tangan saat mengemudi atau ubah pemetaan pada tab **Tombol**.

## Pemetaan untuk jalan pegunungan

**Pengaturan → Tombol → Touge** memakai W untuk gas, S untuk rem kaki, Spasi untuk rem tangan, A/D untuk kemudi dan E/Q untuk naik atau turun gigi. Shift kiri mengoperasikan kopling. M mengganti transmisi, T mengatur kontrol traksi dan Y mengatur ABS. Untuk peta gunakan Tab. Tahan Shift kanan bersama W untuk nitro. Tata letak ini hanya mengubah tombol dan dapat dipilih terpisah dari mobil.

**Mundur otomatis** di tab **Berkendara** muncul saat transmisi Otomatis dipilih. Jika kamu mengaktifkannya, tahan S sesudah berhenti untuk mundur. Saat mundur, W mengerem sebelum kembali maju. Penundaan sekitar 0,28 detik dihitung saat mobil sudah berhenti dan rem tangan dilepas. Menekan kedua pedal bersamaan membatalkan penghitungan. Tanpa opsi ini, gunakan X saat berhenti.

## Mengatur A-Chassis

Di **Pengaturan → A-Chassis**, contoh di bagian atas memperlihatkan mobil yang meluncur 30° ke kiri pada 60 km/jam. Setelan awal menghasilkan permintaan koreksi sekitar 50% ke kiri. Tekan D dan amati peralihan ke input manual. Lepas D dan amati koreksi kembali. Contoh memakai kecepatan dan sudut tetap. Tekan **Y** pada Street PC atau **G** pada Touge saat mengemudi untuk memeriksa apa yang benar-benar terjadi pada mobil.

| Pengaturan | Awal | Cara memakainya |
| --- | --- | --- |
| Kekuatan countersteer · `CSAmt` | 100% | Kurangi jika ingin membalas lebih banyak secara manual. Nilai 0% mematikan koreksi berbasis kecepatan menyamping. |
| Batas input setir · `CSSteerThresh` | 10% | Koreksi hanya aktif saat input lebih kecil dari nilai ini. Stik analog bisa memberi input sebagian. A atau D selalu memberi input penuh. Nilai 0% menutup bantuan ini juga saat netral. |
| Kecepatan minimum · `CSSpeedThresh` | 10 km/jam | Koreksi aktif di atas batas ini. Coba naikkan ke 60 km/jam agar contoh di menu berhenti mengoreksi. |
| Respons setir · `SteerSmoothing` | 3 | Angka kecil memperhalus gerak mendekati sasaran. Angka besar membuat gerakan selesai lebih cepat. |

**Pulihkan A-Chassis** hanya mengembalikan empat nilai itu. Koreksi bekerja saat maju, memakai bantuan kemudi, dengan Bantuan drift aktif. Profil Klasik melewati sistem keyboard baru. Bantuan kemudi **Mati** memberi kontrol langsung pada pengemudi. ABS dan kontrol traksi punya sakelar sendiri.

Angka koreksi adalah proporsi perintah bantuan, terpisah dari sudut fisik roda depan. Saat kamu menahan A atau D, fitur countersteer otomatis berhenti. Bantuan drift masih dapat memilih sudut roda untuk menjaga jalur yang kamu minta. Saat input dilepas, arah koreksi mengikuti gerakan menyamping mobil.

## Respons keyboard

Tekan **K** untuk mencoba profil berikut saat mengemudi. Untuk mengubah satu aspek saja, gunakan penggeser **Kecepatan mulai belok**, **Kembali ke tengah**, atau **Kecepatan berganti arah** pada tab **Kemudi**. Pengaturan ini disimpan sebagai Kustom.

Pengukuran berikut dimulai saat mobil maju sekitar 80 km/jam dengan W ditahan. Waktu dihitung sampai perintah kemudi mencapai 99%. Saat rem tangan digunakan, respons yang lebih bertahap membantu menjaga sudut selip.

| Profil | Penggunaan | A/D | A/D dan Spasi |
| --- | --- | --- | --- |
| Responsif | Mulai di sini | 164 ms | 219 ms |
| Cepat | Tikungan beruntun | 122 ms | 164 ms |
| Halus | Koreksi jalur lebih lembut | 222 ms | 292 ms |
| Klasik | Respons lama, dua arah saling meniadakan | 339 ms | 331 ms |

## Start dan perpindahan arah

Sudut roda depan maksimum Kaze R6 standar dengan preset Jalanan adalah 37°. Saat mulai melaju dengan gas penuh, bantuan tikungan membatasi sudut awal sekitar 14° lalu meningkat hingga 18°. Saat rem tangan dipakai untuk drift, bantuan membolehkan sudut roda lebih besar. Di **Latihan drift**, menahan W dan A atau D selama empat detik dari diam menghasilkan kecepatan 26,4 km/jam tanpa poin drift.

Pengujian arah memakai gas penuh dan satu arah selama 0,54 detik, lalu menekan arah sebaliknya. Kedua tombol bertumpuk selama 0,075 detik. Tabel mengukur waktu sampai **arah laju** berubah 2° ke sisi baru. Ini mencakup waktu mobil bereaksi terhadap gerak roda.

| Laju masuk | Model 2.3 | Model 2.4 | A-Chassis 2.5 |
| --- | --- | --- | --- |
| 15 km/jam | 89 ms | 69 ms | 69 ms |
| 30 km/jam | 181 ms | 161 ms | 167 ms |
| 50 km/jam | 203 ms | 189 ms | 192 ms |
| 70 km/jam | 283 ms | 258 ms | 253 ms |
| 90 km/jam | 353 ms | 331 ms | 325 ms |
| 110 km/jam | 414 ms | 392 ms | 386 ms |
| 130 km/jam | 464 ms | 447 ms | 447 ms |

## Mengambil tikungan

1. Tekan **U** untuk mengatur lalu lintas saat berlatih di Jelajah kota.
2. Untuk belokan 90°, coba masuk dengan gigi dua pada 50–60 km/jam. Gunakan S untuk mengurangi kecepatan sesuai kebutuhan. **W + F** memberi gas separuh pada pemetaan Street PC.
3. Mulai berbelok sebelum mencapai tengah simpang. Lepas tombol arah saat mobil hampir sejajar dengan jalan keluar. Kalau ingin meluncur, coba ketuk Spasi.
4. Jika bagian belakang mobil bergeser ke kanan, tekan D sebentar. Saat bergeser ke kiri, tekan A. Untuk berpindah ke drift sebaliknya, pelajari [drift kiri dan kanan](Drift.md).

Pada uji tanpa rem tangan di Chuo-dori, profil Responsif menyelesaikan belokan kiri dan kanan tanpa benturan di tiga kecepatan. Jadwal masuk dan durasi kemudi berbeda menurut laju. Seluruhnya memakai gigi dua.

| Laju masuk | Waktu sampai arah laju berubah 2° | Jarak maju hingga 2° | Arah keluar |
| --- | --- | --- | --- |
| 60 km/jam | 142 ms | 2,41 m | 90,0° |
| 70 km/jam | 158 ms | 3,14 m | 90,0° |
| 80 km/jam | 181 ms | 4,09 m | 90,0° |

## Membandingkan mobil

Di **Latihan drift**, tarik rem tangan sebentar sambil berbelok. Tekan **Esc** untuk melihat hasil terakhir dari setiap mobil. Pilih baris GT atau RS untuk mengulang dari titik yang sama. Nilai **Selip maks.** mengukur sudut terbesar antara bodi dan arah gerak saat meluncur. **Arah laju** mengukur seberapa jauh lintasan berubah arah sejak rem tangan ditarik. Panah menunjukkan sisi belokan.

Dalam [uji dari titik awal Jelajah kota](tests/editions.test.mjs) semua mobil menerima input yang sama. Pengemudi mulai dari diam, naik ke gigi dua, lalu menahan gas, arah dan rem tangan. Setelah melepas rem tangan, pengemudi membalas setir sebentar. Seluruhnya berhasil keluar dari simpang ke kiri dan kanan tanpa kontak. Waktu penekanan yang sama menghasilkan kecepatan masuk yang berbeda.

| Mobil | Laju masuk | Selip puncak | Perubahan arah laju di akhir |
| --- | --- | --- | --- |
| Kaze R6 | 99,1 km/jam | 38,0° | 90,0° |
| Kaze R6 GT | 96,1 km/jam | 35,5° | 89,2° |
| Kaze R6 RS | 100,0 km/jam | 43,7° | 90,1° |

## Referensi mekanik

- [Drive.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/Drive.luau#L669-L755) dan [A-Chassis Tune.luau](https://github.com/lisphm/A-Chassis/blob/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts/A-Chassis%20Tune.luau#L115-L150) menjadi acuan pedal, gerakan setir, syarat countersteer dan penghalusan. [Kode adaptasi](src/a-chassis.js) memakai satuan simulasi dan respons keyboard Kaze R6.
- [Pengujian traksi](tests/grip.test.mjs), [lintasan Chuo-dori](tests/corners.mjs) dan [uji A-Chassis](tests/a-chassis.test.mjs) mengukur perilaku di Yoru Drive. Jalankan `npm run corners` untuk mengulang uji tikungan biasa.
