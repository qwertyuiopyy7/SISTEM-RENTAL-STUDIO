# Handoff

## Status
Pembaruan lanjutan selesai pada 22 Desember 2026. Aplikasi memakai Node.js, Express, EJS, dan MySQL.

## Perbaikan diterapkan
- Menambahkan proteksi CSRF berbasis token session untuk seluruh form POST, termasuk logout.
- Cookie session kini `httpOnly`, `sameSite: 'lax'`, serta `secure` pada produksi.
- Server gagal mulai bila `SESSION_SECRET` belum diatur; fallback rahasia statis dihapus.
- Session ID diregenerasi setelah login berhasil.
- Logout diubah dari `GET /logout` menjadi `POST /logout`.
- Booking untuk studio dan tanggal yang sama diserialkan dengan MySQL advisory lock agar request paralel tidak meloloskan jadwal bentrok.
- Validasi tanggal kalender diperketat; tanggal seperti `2026-02-31` ditolak.
- Form booking menonaktifkan jam mulai yang membuat waktu selesai melewati pukul 23:00.
- Stok alat kini menghitung booking `pending` atau `confirmed` yang waktunya beririsan. Baris alat dikunci dalam transaksi agar booking paralel tidak melakukan overbooking alat.
- Menambahkan indeks jadwal studio dan relasi alat pada `schema.sql` untuk query booking.
- Menambahkan `npm test` dengan test bawaan Node untuk helper tanggal, waktu, dan stok tersedia.

## Validasi
Jalankan:
```bash
npm test
npm start
```

## Konfigurasi wajib
Isi `.env` dari `.env.example`, terutama `SESSION_SECRET` yang panjang dan acak. Untuk produksi, gunakan HTTPS dan session store persisten; `express-session` MemoryStore masih hanya cocok untuk pengembangan.

## Migrasi database yang sudah ada
`schema.sql` hanya menerapkan indeks pada instalasi baru. Untuk database lama, jalankan sekali:
```sql
ALTER TABLE bookings ADD KEY idx_bookings_studio_schedule (studio_id, booking_date, status, start_time, end_time);
ALTER TABLE booking_equipments ADD KEY idx_booking_equipments_equipment (equipment_id, booking_id);
```

## Pengujian lanjutan
- Jalankan smoke test register, login, booking, pembatalan, dan aksi admin dengan MySQL aktif.
- Uji dua booking pada studio berbeda yang meminta alat sama di jam beririsan; total kuantitas tidak boleh melebihi stok.
- Uji booking berbatasan, misalnya 10:00–11:00 dan 11:00–12:00; keduanya harus diterima.
