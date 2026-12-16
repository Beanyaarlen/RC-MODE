# Yoru Drive 2.5 · Main bareng di Wi-Fi

Dua sampai empat pemain bisa berkendara bersama di Kota Aoba. Satu PC membuka server dan bisa ikut menyetir. PC lain hanya perlu Chrome atau Edge dengan WebGL 2 dan keyboard. Semua aset sudah ada di paket. Setelah siap, permainan lokal bisa berjalan tanpa internet.

## Mulai di PC host

1. Gunakan jaringan Wi-Fi pribadi yang sama dengan teman. Jalankan **Yoru Wi-Fi → Main Bareng.cmd**. Jika memakai unduhan ZIP, ekstrak **seluruh folder** lebih dahulu. Di PC host perlu Node.js 20 atau lebih baru. Kalau belum ada, pasang [Node.js LTS](https://nodejs.org/en/download) di PC host.
2. Pilih antarmuka Wi-Fi jika ada pilihan. Biarkan jendela server terbuka. Jika browser tidak muncul, salin alamat **Untuk host** ke Chrome atau Edge.
3. Masukkan nama, pilih Kaze R6, GT, atau RS lalu klik **Masuk kota**. Tautan lengkap mengisi PIN secara otomatis.
4. Tekan **Esc → Salin undangan** dan bagikan ke teman satu Wi-Fi. Tautan yang sama bertuliskan **Untuk teman** di jendela server. Kalau salin otomatis tidak didukung, pilih teks lalu tekan **Ctrl+C**.
5. Teman membuka tautan itu di browser masing-masing. Minta mereka memakai nama berbeda. Jika tautannya terpotong, isikan PIN enam angka dari jendela host.

Alamat yang dimulai dengan `127.0.0.1` hanya berlaku di PC host. Untuk latihan sendiri, buka undangan di dua browser dengan nama berbeda. Setiap kali server dimulai, PIN dibuat ulang. Untuk mengakhiri semua koneksi, tekan **Ctrl+C** di jendela server atau tutup jendela itu.

## Selama berkendara

| Tombol bawaan Street PC | Fungsi |
| --- | --- |
| W / S, A / D | Gas, rem kaki, kemudi kiri dan kanan |
| Spasi | Rem tangan roda belakang |
| E / Q | Naik dan turun gigi, juga bisa pakai Shift kanan dan Ctrl kanan |
| G | Beralih dari Manual ke Manual + kopling, lalu Otomatis |
| H / L / J | Klakson, lampu depan dan hazard |
| Esc atau M | Buka room, lihat peta dan salin undangan |
| Enter | Siap balap atau batalkan kesiapan |
| R | Pulihkan mobil. Saat lomba berlangsung, kembali ke gerbang terakhir dengan penalti 3 detik |

### Jelajah dan drift

Semua muncul di Dermaga Aoba. Ikuti penanda berwarna di minimap. Tekan **Esc → Ke dermaga** untuk berkumpul lagi sekaligus memulihkan bensin, ban, mesin dan nitro. Kamu bisa bebas keluar dari area latihan dan menjelajah. Nama di atas mobil teman ikut menampilkan poin saat drift.

Untuk mencatat tandem, jaga jarak sekitar 3–27 meter, arahkan kedua mobil sejajar, lalu mulai drift ke arah yang sama. Saat kedua mobil sama-sama meluncur, timer tandem berjalan. Lihat rekor room di menu **Esc**. Suara mesin teman dan klakson mengikuti arah serta jarak mobil. Gunakan **Pengaturan → Grafis & suara** untuk menyesuaikan volume.

### Balap singkat

Pemain yang pertama masuk memilih rute dari menu **Esc**. Hak pilih berpindah ke pemain berikutnya bila dia keluar. Selama server berjalan, pemain lain tetap bisa berada di kota.

- **Kaigan 402** melewati empat gerbang dalam lintasan lurus sepanjang 402 meter.
- **Sprint Akari** melewati delapan gerbang dan dua tikungan kanan sepanjang 940 meter.

Setiap pemain menekan **Enter** saat berkendara atau memilih **Siap balap** dari menu. Perubahan rute menghapus status siap. Semua pemain otomatis masuk ke garis start setelah semuanya siap. Tunggu hitung mundur **3, 2, 1, GAS!**. Untuk langsung mencoba dengan perpindahan gigi otomatis, tekan **G** sampai indikator **AT** muncul sebelum siap.

Server memeriksa gerbang secara berurutan dan mengirim klasemen ke semua pemain. Setelah satu pemain finis, pemain lain memiliki maksimal 25 detik lagi. DNF berarti belum berhasil finis. Sesudah hasil ditampilkan, balapan bisa diulang dari room yang sama. Pemain yang masuk di tengah lomba dapat berkeliling dulu sambil menunggu kesempatan berikutnya.

## Batas versi Wi-Fi

- Room ini untuk teman di jaringan pribadi tepercaya. Koneksinya menggunakan HTTP dan WebSocket lokal tanpa enkripsi. Bagikan PIN hanya kepada teman. Jangan meneruskan port ke internet.
- Mobil dapat saling melewati. Dinding dan pembatas jalan tetap memiliki benturan. Lalu lintas kota dan aktivitas karier hanya tersedia di mode solo.
- Menu menghentikan mobilmu saja. Waktu balapan dan mobil teman tetap berjalan. Bila koneksi terputus, masuk lagi memakai tautan host. Jika server dimulai ulang, gunakan tautan baru.
- Progres, uang, rekor lomba, bahan bakar dan keausan solo tidak dibebankan ke sesi bersama. Pilihan mobil dan setelan tersimpan di browser untuk alamat itu. Profil berkas offline, alamat host dan situs GitHub bisa berbeda. Gunakan **Karier → Profil** di menu solo untuk memindahkan progres secara manual.
- Setiap PC menjalankan fisika mobilnya sendiri. Host mengatur slot, waktu, titik start, urutan gerbang dan hasil. Data posisi serta skor drift berasal dari browser pemain. Gunakan untuk main santai dengan teman. Server tidak menyediakan akun atau peringkat publik.
- Server tidak mengubah firewall, membuka akses internet publik, atau mengirim berkas lokal lain ke teman.

## Kalau teman tidak bisa masuk

| Gejala | Yang perlu diperiksa |
| --- | --- |
| Hanya PC Ini | Hubungkan host ke Wi-Fi dengan IPv4 lokal, lalu jalankan ulang. Pastikan memilih jaringan yang benar jika tersedia lebih dari satu. |
| Browser membuka menu solo | Gunakan tautan dari jendela server saat ini, lengkap dengan `http://`, port dan PIN. |
| Halaman tidak terbuka di PC kedua | Gunakan alamat Untuk teman. Pastikan host tetap hidup, jaringan tamu tidak mengisolasi perangkat dan kedua PC berada di subnet yang sama. Server mencoba port 8787 lalu port berikutnya sampai 8796. |
| Windows menanyakan izin | Untuk jaringan rumah yang kamu percaya, periksa izin aplikasi Node.js pada jaringan privat. Biarkan firewall aktif. Lihat [panduan Microsoft](https://support.microsoft.com/en-us/windows/risks-of-allowing-apps-through-windows-firewall-654559af-3f54-3dcf-349f-71ccd90bcc5c). |
| PIN ditolak atau nama sudah dipakai | Buka tautan terbaru atau gunakan nama lain. Setelah delapan percobaan PIN salah, tunggu 30 detik. |
| Game terasa berat | Gunakan satu jendela game per PC dan pilih **Pengaturan → Grafis & suara → Rendah**. |

## Menaruh game di GitHub

GitHub menyimpan repositori. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) menyajikan situs statis. Di situs ini orang bisa main solo atau mengunduh paket host. Sesi multiplayer tetap dijalankan oleh satu PC di Wi-Fi setempat. Pemain di jaringan berbeda memerlukan server daring tersendiri.

1. [Buat repositori](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository) di GitHub, misalnya `yoru-drive`. Jika memakai GitHub Free, gunakan repo publik untuk Pages hanya bila siap membagikan game ke publik. Centang pembuatan README agar cabang utama langsung tersedia.
2. Di **Add file → Upload files**, unggah **isi** folder `GitHub Pages` ke tingkat teratas repo. Pastikan **index.html** dan **Yoru-WiFi.zip** berdampingan. Biarkan ZIP tetap utuh dengan nama aslinya. Simpan dengan **Commit changes**. [Panduan unggah berkas](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).
3. Buka **Settings → Pages → Build and deployment → Deploy from a branch**. Pilih cabang yang berisi kedua berkas tadi, biasanya **main**, lalu **/(root) → Save**. [Panduan sumber publikasi](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
4. Buka tautan **Visit site** setelah publikasi selesai. Uji **Jelajah kota** dan **Main bareng → Unduh paket Wi-Fi untuk host**. Tautan undangan dari PC host hanya digunakan untuk sesi lokal. Hindari memasukkan PIN, rekaman pribadi, atau berkas profil ke repo.

Jika ingin membagikan kode yang bisa diedit, tersedia arsip **Yoru Drive - Kode Sumber 2.5 Wi-Fi.zip**. Ekstrak arsip itu sebagai proyek tersendiri. Sertakan sumber dan lisensi yang disediakan. Berkas siap pakai di folder GitHub Pages sudah memuat kredit game serta sumber adaptasi A-Chassis.

## Menjalankan dari kode sumber

Gunakan Node.js LTS dan npm di folder yang berisi `package.json`.

```sh
npm ci
npm test
npm run package:wifi
npm run wifi
```

Buka tautan host yang dicetak di terminal. Pada Windows, peluncur **Main Bareng.cmd** juga tersedia di folder **Yoru Wi-Fi**. Untuk uji satu PC tanpa mendengarkan jaringan Wi-Fi, jalankan `npm run wifi -- --loopback`. Perintah `npm run test:wifi` menguji logika room, WebSocket lokal, dan dua sesi browser terpisah di Chrome serta Edge. Perintah `npm run build` tetap menghasilkan HTML solo.

Kode sumber multiplayer berada di `src/lan`. File `host.js` hanya melayani halaman game serta koneksi di jalur `/room`. Pemain mengirim keadaan mobil 20 kali per detik. Tampilan mobil teman memakai interpolasi dan berhenti memperkirakan posisi setelah 100 milidetik. Mesin suara membentuk bunyi dari putaran mesin, status klakson, posisi dan selip ban. Tidak ada koneksi ke layanan pencarian pemain atau perekaman keyboard di luar game. Paket server menyertakan [ws](https://github.com/websockets/ws) beserta lisensi MIT.
