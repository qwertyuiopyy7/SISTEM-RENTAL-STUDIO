PRD: Aplikasi Rental Studio Musik
Stack: JavaScript (Node.js + Express) · MySQL · EJS/HTML + CSS + JS
Versi: 1.0 · Tujuan dokumen: dapat diberikan ke developer/AI coding agent untuk dibangun sekali jalan (one-shot).
1. Ringkasan
Aplikasi web untuk mengelola penyewaan studio musik: pelanggan dapat melihat studio, memilih jadwal, menyewa alat tambahan, dan melakukan booking; admin mengelola data studio, alat, booking, dan pembayaran. Aplikasi memakai MySQL dengan 5 tabel (melebihi syarat minimal 3) dan relasi foreign key.
2. Tujuan & Non-Tujuan
Tujuan
• CRUD lengkap untuk data utama (studio, alat, booking).
• Mencegah booking bentrok jadwal pada studio yang sama.
• Menghitung total biaya otomatis (sewa studio per jam + alat tambahan).
• Dashboard admin sederhana (jumlah booking, pendapatan).
Non-Tujuan
• Payment gateway nyata (cukup status pembayaran manual).
• Aplikasi mobile native, notifikasi email/WhatsApp.
3. Pengguna
Peran	Kemampuan
Admin	Login, kelola studio, alat, lihat/ubah status semua booking, konfirmasi pembayaran, lihat laporan
Pelanggan	Registrasi, login, lihat studio, buat booking, lihat riwayat, batalkan booking (status pending)
4. Fitur (Functional Requirements)
F1. Autentikasi
• Registrasi pelanggan (nama, email, password, telepon). Password di-hash (bcrypt).
• Login/logout dengan session (express-session). Role: admin / customer.
• Middleware proteksi rute berdasarkan role.
F2. Manajemen Studio (admin)
• CRUD studio: nama, deskripsi, kapasitas, harga per jam, status (active/inactive).
• Pelanggan melihat daftar studio aktif beserta harga.
F3. Manajemen Alat (admin)
• CRUD alat tambahan (mis. gitar, drum, mic, keyboard): nama, harga sewa per sesi, stok.
F4. Booking (pelanggan)
• Form: pilih studio, tanggal, jam mulai, durasi (1–8 jam), pilih alat tambahan + jumlah.
• Validasi: tanggal tidak boleh lampau; jam operasional 09:00–23:00; tidak boleh bentrok dengan booking lain berstatus pending/confirmed di studio yang sama; jumlah alat tidak melebihi stok.
• Total harga = (harga_per_jam × durasi) + Σ(harga alat × jumlah).
• Status awal pending, pembayaran unpaid.
F5. Manajemen Booking (admin)
• Daftar semua booking dengan filter status dan tanggal.
• Ubah status: pending → confirmed → completed, atau cancelled.
• Tandai pembayaran paid.
F6. Riwayat Pelanggan
• Pelanggan melihat booking miliknya dan dapat membatalkan selama status pending.
F7. Dashboard Admin
• Kartu ringkas: total booking, booking hari ini, total pendapatan (paid), jumlah studio.
5. Desain Database (MySQL)
Nama database: rental_studio_musik
CREATE DATABASE IF NOT EXISTS rental_studio_musik CHARACTER SET utf8mb4;
USE rental_studio_musik;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('admin','customer') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE studios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  capacity INT NOT NULL DEFAULT 4,
  price_per_hour DECIMAL(10,2) NOT NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE equipments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price_per_session DECIMAL(10,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0
);

CREATE TABLE bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  studio_id INT NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_hours INT NOT NULL,
  total_price DECIMAL(12,2) NOT NULL,
  status ENUM('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending',
  payment_status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (studio_id) REFERENCES studios(id)
);

CREATE TABLE booking_equipments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  equipment_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  subtotal DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (equipment_id) REFERENCES equipments(id)
);
Relasi: users 1—N bookings, studios 1—N bookings, bookings 1—N booking_equipments N—1 equipments (relasi many-to-many bookings ↔ equipments lewat tabel pivot).
Data seed (wajib):
• Admin: admin@studio.com / admin123 (di-hash saat seeding).
• 3 studio (mis. Studio A 150.000/jam, Studio B 200.000/jam, Studio C 300.000/jam).
• 5 alat (gitar listrik, bass, drum tambahan, mic wireless, keyboard) dengan stok.
6. Aturan Bisnis
1.  Bentrok jika pada studio_id + booking_date yang sama, rentang [start_time, end_time) beririsan dengan booking berstatus pending/confirmed. Kondisi: start_baru < end_lama AND end_baru > start_lama.
2.  end_time = start_time + duration_hours; tidak boleh melewati 23:00.
3.  Stok alat dicek terhadap pemakaian alat pada booking lain yang beririsan waktu (atau, versi sederhana: cek quantity <= stock).
4.  Booking dan item alatnya disimpan dalam satu transaksi MySQL (rollback jika gagal).
5.  Booking cancelled tidak dihitung dalam pendapatan maupun pengecekan bentrok.
6.  Studio/alat yang sudah dipakai booking tidak dihapus permanen; gunakan status inactive atau tolak hapus.
7. Endpoint / Halaman
Metode	Rute	Akses	Fungsi
GET/POST	/register, /login	publik	Registrasi & login
GET	/logout	login	Logout
GET	/studios	login	Daftar studio
GET/POST	/bookings/new	customer	Form & simpan booking
GET	/bookings/my	customer	Riwayat booking
POST	/bookings/:id/cancel	customer	Batalkan (pending)
GET	/admin	admin	Dashboard
CRUD	/admin/studios	admin	Kelola studio
CRUD	/admin/equipments	admin	Kelola alat
GET	/admin/bookings	admin	Daftar booking + filter
POST	/admin/bookings/:id/status	admin	Ubah status
POST	/admin/bookings/:id/pay	admin	Tandai paid
Tambahan: endpoint JSON GET /api/availability?studio_id=&date= untuk menampilkan slot terpakai di form booking.
8. Persyaratan Non-Fungsional
• Keamanan: query parameterized (mysql2 prepared statements) untuk cegah SQL injection; password bcrypt; session secret dari .env; escape output di template.
• Validasi: server-side untuk semua input; pesan error jelas dalam Bahasa Indonesia.
• UI: responsif sederhana, tema gelap bernuansa musik, navigasi jelas, flash message sukses/gagal.
• Kode: struktur MVC sederhana, async/await, komentar singkat Bahasa Indonesia.
9. Arsitektur & Struktur Proyek
rental-studio/
├─ package.json
├─ .env.example        # DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, SESSION_SECRET, PORT
├─ schema.sql          # DDL di atas
├─ seed.sql / seed.js  # data awal
├─ app.js              # entry point Express
├─ config/db.js        # pool mysql2/promise
├─ middleware/auth.js  # isLoggedIn, isAdmin, isCustomer
├─ routes/             # auth, studios, bookings, admin
├─ controllers/        # logika tiap modul
├─ views/              # EJS: layout, auth, studios, bookings, admin
└─ public/             # css, js
Dependensi: express, mysql2, ejs, express-session, bcrypt (atau bcryptjs), dotenv, connect-flash (opsional), method-override.
10. Kriteria Penerimaan (Acceptance Criteria)
[ ] npm install lalu npm start menjalankan aplikasi tanpa error setelah schema.sql dan seed dijalankan.
[ ] Registrasi, login, logout berfungsi; rute admin tidak bisa diakses customer.
[ ] CRUD studio dan alat berfungsi dari panel admin.
[ ] Booking yang bentrok ditolak dengan pesan jelas.
[ ] Total harga terhitung benar (studio + alat) dan tersimpan.
[ ] Admin dapat mengubah status booking dan menandai paid; dashboard menampilkan angka yang sesuai.
[ ] Minimal 3 tabel (di sini 5) dengan foreign key aktif.
[ ] README berisi langkah instalasi, konfigurasi .env, dan akun admin default.
11. Rencana Pengerjaan (Urutan)
1.  Setup proyek, koneksi DB, schema + seed.
2.  Autentikasi & middleware role.
3.  CRUD studio dan alat (admin).
4.  Alur booking + validasi bentrok + transaksi.
5.  Manajemen booking admin + dashboard.
6.  Styling, validasi akhir, README.
12. Handoff
Konteks: Tugas proyek kuliah/sekolah: aplikasi JavaScript dengan DBMS MySQL, minimal 3 tabel, tema rental studio musik.
Status: Implementasi selesai (kode aplikasi, `schema.sql`, `seed.js`, `seed-dummy.js`, dan `README.md` telah dibuat serta dijalankan seeding-nya ke MySQL lokal).
Keputusan yang sudah diambil:
• Stack: Node.js + Express + EJS + mysql2 (server-rendered, tanpa framework frontend agar mudah dijalankan).
• 5 tabel: users, studios, equipments, bookings, booking_equipments.
• Pembayaran manual (status paid/unpaid), tanpa payment gateway.
• Dua role: admin dan customer (password di-hash menggunakan `bcryptjs`).
Peningkatan tambahan yang sudah diterapkan:
• Kolom `facilities` pada tabel `studios` untuk menampilkan alat bawaan di tiap ruangan pada `/studios`, `/bookings/new`, dan CRUD admin `/admin/studios`.
• Skrip `seed-dummy.js` (`npm run seed:dummy`) untuk mengisi 15 data dummy booking dan 5 akun pelanggan dummy.
• 3 grafik SVG interaktif offline di Dashboard Admin (`/admin`) melalui `public/js/dashboard-charts.js` (tren harian, distribusi status, dan performa studio).
• Filter lanjutan di `/admin/bookings` (pencarian nama/email/#ID, studio, status sesi, status pembayaran, tanggal, pengurutan, dan ringkasan nilai paid/unpaid).
Asumsi (ubah jika perlu): jam operasional 09:00–23:00; durasi 1–8 jam; satu studio per booking; stok alat dicek sederhana.
Akun uji:
• Admin: `admin@studio.com` / `admin123`
• Pelanggan dummy: `budi@studio.test` (dan `siti@`, `andi@`, `dewi@`, `rizky@studio.test`) / `password123`
Langkah berikutnya: jalankan `npm start` lalu uji seluruh alur aplikasi di browser menggunakan checklist Bagian 10.
Risiko / hal yang perlu dicek saat pengujian: logika bentrok jadwal (uji batas jam, mis. 10:00–11:00 vs 11:00–12:00 harus lolos), rollback transaksi, dan proteksi rute role admin vs customer.