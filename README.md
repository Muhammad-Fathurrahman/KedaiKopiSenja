# Kenangan Senja

Portofolio fullstack untuk kedai kopi fiktif di Bandung. Pengunjung bisa menjelajahi racikan kopi, memesan meja dan menukar poin. Admin mengelola katalog, pesanan dan reservasi dari dasbor yang terhubung ke database lokal.

![Beranda Kenangan Senja](docs/desktop.webp)

[Tampilan ponsel](docs/mobile.webp) · [Animasi uap](docs/uap.webp) · [Perjalanan kopi](docs/journey.webp) · [Produk 3D](docs/product.webp) · [Dasbor](docs/admin.webp)

## Build untuk AWS Amplify

Jalankan `npm run build` untuk menyalin aset frontend ke folder `dist`. Konfigurasi `amplify.jsonc` mengarahkan Amplify ke folder tersebut. Hasil build adalah pratinjau statis. Login, dasbor, data pesanan, reservasi dan poin memerlukan backend yang terhubung secara terpisah. Simulasi pembayaran dan reservasi di pratinjau tidak tersimpan di server.

## Menjalankan versi lengkap

Gunakan Node.js 22.13 atau lebih baru. Buka terminal di folder utama proyek. Untuk instalasi baru jalankan `npm ci` sekali, lalu jalankan `npm start`. Di PowerShell kamu juga bisa menggunakan `npm.cmd start`.

Buka [beranda lokal](http://127.0.0.1:3000). Biarkan terminal berjalan saat menggunakan situs. Ctrl+C menghentikan server. Jalankan kembali dengan `npm start`.

SQLite bawaan Node.js menyimpan akun, menu dan transaksi di `.senja/kedai.sqlite`. XAMPP boleh dimatikan. Folder ini bersifat pribadi dan diabaikan Git. Salin folder saat server mati jika perlu cadangan.

Untuk memakai database MySQL lama, salin `.env.example` ke `.env`, pilih `DB_ENGINE=mysql`, sesuaikan koneksi dan aktifkan layanan MySQL sebelum menjalankan server. Kedua penyimpanan terpisah. Data tidak disalin otomatis.

## Membuka dasbor

1. Simpan kata sandi admin yang ditampilkan di terminal saat pertama kali menjalankan server.
2. Klik ikon akun di beranda. Pilih [Login Admin](http://127.0.0.1:3000/#admin) untuk masuk dengan kata sandi saja. Pilih [Login Pengguna](http://127.0.0.1:3000/#login) untuk masuk dengan email dan kata sandi atau mendaftar melalui **Daftar Teman Senja**.
3. Jika lupa, jalankan `npm run admin` dari terminal kedua di folder yang sama. Kata sandi baru muncul di terminal dan sesi admin lokal sebelumnya berakhir.

![Dasbor penjualan dengan data ilustrasi dari pengujian](docs/admin.webp)

Dasbor menampilkan penjualan tujuh hari terakhir berdasarkan tanggal pemesanan dalam WIB. Grafik hanya menghitung pesanan yang sudah selesai. Gunakan **Perbarui** untuk memuat transaksi baru. Data transaksi pada gambar berasal dari database pengujian yang terpisah.

## Skenario demo pelanggan dan admin

Gunakan jendela privat untuk akun pelanggan kedua agar sesi admin tetap terbuka.

1. Dari **Racikan andalan**, lihat detail Es Kopi Senja. Geser menu, pilih kategori atau cari bahan melalui ikon pencarian. Keranjang disimpan di `localStorage` jika tersedia.
2. Daftarkan pelanggan dan ajukan reservasi untuk 1–6 orang. Kedai menyediakan 12 kursi per sesi dua jam, mulai pukul 10.00 hingga sesi terakhir pukul 20.00 WIB. Pilih jadwal dalam 30 hari ke depan. Di dasbor, buka **Reservasi** lalu pilih **Dikonfirmasi**.
3. Masukkan empat Cappuccino ke keranjang dengan harga awal Rp25.000 per cangkir. Pilih QRIS, debit atau tunai. Coba hasil simulasi **Gagal** untuk memeriksa keranjang, lalu **Berhasil** untuk melihat ringkasan yang bisa disalin.
4. Di dasbor, ubah status pesanan dari **Baru** ke **Diproses** lalu **Selesai**. Buka kembali ikon akun pelanggan untuk melihat status reservasi, riwayat dan 10 poin dari transaksi Rp100.000.
5. Tukarkan 10 poin untuk diskon Rp10.000 pada pesanan berikutnya dengan minimum belanja Rp10.000. Pembatalan pesanan mengembalikan poin yang dipakai.
6. Di **Menu & Produk**, coba menambah, mengubah atau menghapus produk. Foto dapat dipilih dari koleksi lokal. Muat ulang beranda untuk melihat katalog terbaru. Foto utama dan model Senja Blend merupakan aset khusus yang tetap ditampilkan saat produk aslinya tidak tersedia.

Semua pembayaran dan reservasi adalah simulasi. Akun, riwayat dan transaksi disimpan di database lokal. Gunakan data contoh. Formulir kontak hanya memvalidasi isian dan tidak mengirim pesan. Tautan lokasi membuka peta wilayah Bandung.

## Animasi dan konten

- Gerakkan kursor melewati uap Cappuccino atau Espresso. Uap WebGL 2 menghilang saat Iced Latte tampil. Saat WebGL 2 tidak tersedia, halaman memakai uap CSS dan gambar kemasan.
- Gulir perlahan di **Perjalanan Kopi** untuk mengisi cangkir. Di **Produk**, gerakkan kursor di sekitar biji kopi, seret kemasan atau pilih tombol putar dengan keyboard.
- Buka foto di galeri, geser ulasan dengan panah, baca tiga artikel di Jurnal Kopi dan buka pertanyaan di FAQ. Ulasan bersifat fiktif.
- Three.js dimuat saat bagian produk mendekati layar. Animasi uap dan kemasan berhenti di luar layar. Pengaturan sistem untuk mengurangi gerakan menonaktifkan gerakan otomatis dan mempertahankan kontrol manual.

## Pratinjau statis

Buka `index.html` di browser atau melalui Live Server pada port 5501. Semua font, ikon, foto dan Three.js tersedia lokal. Mode ini memakai katalog bawaan, dengan simulasi keranjang, pembayaran dan reservasi tanpa penyimpanan ke server. Akun, poin, dasbor dan riwayat memerlukan versi lengkap. Alur FTP statis dalam repositori tidak menjalankan Node.js atau database. Simpan konfigurasi lokal di `.env` dan hindari membagikan file tersebut atau membuka server pengembangan ke internet.

## Pengujian

```sh
npm test
```

Pada mode SQLite, tes memakai memori. Pada mode MySQL, pengujian integrasi membuat database sementara bernama `senja_test_*` dan menghapusnya saat selesai. Pengguna database memerlukan izin membuat dan menghapus database uji. Cakupan meliputi sesi akun, hak admin, katalog dan harga, transaksi, penukaran poin serentak, pembatalan dan batas kapasitas reservasi.

## Struktur proyek

| Berkas                                                                                              | Fungsi                                                 |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `index.html`                                                                                        | Halaman utama, ikon SVG dan dialog                     |
| `css/`                                                                                              | Tata letak, animasi, belanja dan dasbor                |
| `js/catalog.js`                                                                                     | Data awal dan koordinat uap untuk setiap foto          |
| `js/script.js`, `js/experience.js`                                                                  | Navigasi, animasi gulir, galeri, ulasan dan jurnal     |
| `js/steam.js`, `js/product-3d.js`                                                                   | Uap volumetrik dan model interaktif                    |
| `js/client.js`, `js/shop.js`, `js/account.js`                                                       | Akses API, checkout, reservasi dan akun                |
| `server/index.js`, `server/database.js`, `server/sqlite.js`, `server/mysql.js`, `server/schema.sql` | Express, sesi, transaksi dan struktur database         |
| `server/admin.js`, `server/admin.html`, `js/admin.js`                                               | Pemberian peran admin dan dasbor                       |
| `tests/api.test.js`                                                                                 | Pengujian integrasi API                                |
| `js/vendor/`, `fonts/`                                                                              | Three.js r180, Cormorant Garamond, DM Sans dan lisensi |
| `img/`, `img/original/`                                                                             | Aset aktif dan arsip gambar awal                       |

Dikembangkan dari [Kedai Kopi Kenangan Senja karya Sandhika Galih](https://github.com/sandhikagalih/kedai-kopi-kenangan-senja). Foto baru dibuat dengan imagegen bawaan. [Catatan aset dan prompt](docs/visuals.md) memuat rincian setiap gambar.
#   K e d a i K o p i S e n j a  
 #   K e d a i K o p i S e n j a  
 
