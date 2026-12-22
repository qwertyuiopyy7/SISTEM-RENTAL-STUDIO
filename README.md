# Sistem Rental Studio Musik (SoundStage Studio)

Aplikasi web manajemen penyewaan studio musik berbasis **Node.js**, **Express**, **EJS**, dan **MySQL** (`mysql2/promise`).

## Fitur Utama

- **Autentikasi & Role (`admin` / `customer`)**: Registrasi pelanggan, login/logout dengan `express-session`, password di-hash menggunakan `bcryptjs`, serta proteksi rute per role.
- **Manajemen Studio & Alat (Admin)**: CRUD lengkap untuk studio musik dan peralatan tambahan. Studio yang sudah memiliki riwayat booking tidak dihapus permanen melainkan diubah ke `inactive`, dan alat yang pernah dipakai booking ditolak penghapusannya.
- **Booking Pelanggan**: Pemilihan studio, tanggal, jam mulai (operasional `09:00 - 23:00`), durasi (`1 - 8 jam`), alat tambahan, estimasi biaya otomatis, pengecekan jadwal terpakai via `GET /api/availability`, validasi anti-bentrok jadwal, dan penyimpanan dalam transaksi MySQL.
- **Riwayat & Pembatalan**: Pelanggan dapat melihat riwayat booking dan membatalkan booking selama berstatus `pending`.
- **Manajemen Booking & Dashboard (Admin)**: Filter booking berdasarkan status & tanggal, ubah status (`pending -> confirmed -> completed` atau `cancelled`), tandai pembayaran `paid`, serta ringkasan statistik di dashboard.

## Struktur Database

Database `rental_studio_musik` memiliki 5 tabel berelasi foreign key:
1. `users`
2. `studios`
3. `equipments`
4. `bookings`
5. `booking_equipments`

## Langkah Instalasi

1. **Install dependensi**
   ```bash
   npm install
   ```

2. **Konfigurasi Environment**
   Salin file `.env.example` menjadi `.env`, lalu sesuaikan kredensial MySQL Anda:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=rental_studio_musik
   SESSION_SECRET=ganti_dengan_secret_yang_aman_dan_panjang
   ```

3. **Buat Database & Tabel**
   Jalankan file `schema.sql` di MySQL (via CLI, phpMyAdmin, MySQL Workbench, atau Laragon/XAMPP):
   ```bash
   mysql -u root -p < schema.sql
   ```

4. **Jalankan Seeding Data Awal**
   ```bash
   npm run seed
   ```
   Perintah ini membuat 1 akun admin, 3 studio musik, dan 5 alat tambahan.

5. **Jalankan Aplikasi**
   ```bash
   npm start
   ```
   Buka browser dan akses `http://localhost:3000`.

## Akun Admin Default

- **Email**: `admin@studio.com`
- **Password**: `admin123`

## Asumsi yang Digunakan

- Jam operasional studio adalah **09:00 – 23:00**.
- Durasi sewa per booking adalah **1 – 8 jam**.
- Satu transaksi booking untuk satu studio; stok alat dihitung dari sisa stok setelah booking `pending` atau `confirmed` yang waktunya beririsan.
- Pembayaran dicatat secara manual oleh admin (`unpaid` / `paid`).
