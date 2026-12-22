// Script untuk menambahkan 15 data dummy booking (beserta akun pelanggan dummy & item alat)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./config/db');

function formatDateOffset(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function seedDummy() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    console.log('Menambahkan data dummy...');

    // 1. Pastikan ada beberapa akun pelanggan dummy
    const dummyCustomers = [
      { name: 'Budi Santoso', email: 'budi@studio.test', phone: '081211110001' },
      { name: 'Siti Rahma', email: 'siti@studio.test', phone: '081211110002' },
      { name: 'Andi Pratama', email: 'andi@studio.test', phone: '081211110003' },
      { name: 'Dewi Lestari', email: 'dewi@studio.test', phone: '081211110004' },
      { name: 'Rizky Hidayat', email: 'rizky@studio.test', phone: '081211110005' }
    ];

    const customerIds = [];
    const defaultPasswordHash = await bcrypt.hash('password123', 10);

    for (const c of dummyCustomers) {
      const [existing] = await connection.execute('SELECT id FROM users WHERE email = ?', [c.email]);
      if (existing.length > 0) {
        customerIds.push(existing[0].id);
      } else {
        const [res] = await connection.execute(
          'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
          [c.name, c.email, defaultPasswordHash, c.phone, 'customer']
        );
        customerIds.push(res.insertId);
      }
    }

    // 2. Ambil daftar studio dan alat yang ada di DB
    const [studios] = await connection.execute('SELECT id, name, price_per_hour FROM studios ORDER BY id ASC');
    const [equipments] = await connection.execute('SELECT id, name, price_per_session, stock FROM equipments ORDER BY id ASC');

    if (studios.length === 0) {
      throw new Error('Tidak ada data studio di database. Jalankan "npm run seed" terlebih dahulu.');
    }

    // 3. Definisikan 15 data dummy booking dengan jadwal tidak bentrok
    const dummyBookings = [
      { custIdx: 0, studioIdx: 0, dayOffset: -4, start: '09:00:00', duration: 2, status: 'completed', pay: 'paid', eqs: [{ idx: 0, qty: 1 }, { idx: 3, qty: 2 }] },
      { custIdx: 1, studioIdx: 1, dayOffset: -3, start: '11:00:00', duration: 3, status: 'completed', pay: 'paid', eqs: [{ idx: 1, qty: 1 }] },
      { custIdx: 2, studioIdx: 2, dayOffset: -3, start: '14:00:00', duration: 2, status: 'completed', pay: 'paid', eqs: [{ idx: 4, qty: 1 }, { idx: 3, qty: 2 }] },
      { custIdx: 3, studioIdx: 0, dayOffset: -2, start: '13:00:00', duration: 2, status: 'cancelled', pay: 'unpaid', eqs: [] },
      { custIdx: 4, studioIdx: 1, dayOffset: -2, start: '16:00:00', duration: 3, status: 'completed', pay: 'paid', eqs: [{ idx: 2, qty: 1 }] },
      { custIdx: 0, studioIdx: 2, dayOffset: -1, start: '10:00:00', duration: 4, status: 'completed', pay: 'paid', eqs: [{ idx: 0, qty: 2 }, { idx: 1, qty: 1 }] },
      { custIdx: 1, studioIdx: 0, dayOffset: -1, start: '15:00:00', duration: 2, status: 'completed', pay: 'paid', eqs: [{ idx: 3, qty: 1 }] },
      { custIdx: 2, studioIdx: 0, dayOffset: 0, start: '09:00:00', duration: 2, status: 'confirmed', pay: 'paid', eqs: [{ idx: 0, qty: 1 }] },
      { custIdx: 3, studioIdx: 1, dayOffset: 0, start: '13:00:00', duration: 3, status: 'confirmed', pay: 'unpaid', eqs: [{ idx: 1, qty: 1 }, { idx: 2, qty: 1 }] },
      { custIdx: 4, studioIdx: 2, dayOffset: 0, start: '17:00:00', duration: 2, status: 'pending', pay: 'unpaid', eqs: [{ idx: 4, qty: 1 }] },
      { custIdx: 0, studioIdx: 0, dayOffset: 1, start: '10:00:00', duration: 2, status: 'confirmed', pay: 'paid', eqs: [{ idx: 3, qty: 2 }] },
      { custIdx: 1, studioIdx: 1, dayOffset: 1, start: '14:00:00', duration: 2, status: 'pending', pay: 'unpaid', eqs: [{ idx: 0, qty: 1 }] },
      { custIdx: 2, studioIdx: 2, dayOffset: 2, start: '11:00:00', duration: 3, status: 'confirmed', pay: 'unpaid', eqs: [{ idx: 4, qty: 1 }, { idx: 3, qty: 1 }] },
      { custIdx: 3, studioIdx: 0, dayOffset: 2, start: '18:00:00', duration: 2, status: 'pending', pay: 'unpaid', eqs: [] },
      { custIdx: 4, studioIdx: 1, dayOffset: 3, start: '15:00:00', duration: 4, status: 'pending', pay: 'unpaid', eqs: [{ idx: 0, qty: 1 }, { idx: 1, qty: 1 }, { idx: 2, qty: 1 }] }
    ];

    for (const item of dummyBookings) {
      const userId = customerIds[item.custIdx % customerIds.length];
      const studio = studios[item.studioIdx % studios.length];
      const bookingDate = formatDateOffset(item.dayOffset);

      const startHour = Number(item.start.slice(0, 2));
      const endHour = startHour + item.duration;
      const endTime = `${String(endHour).padStart(2, '0')}:00:00`;

      let eqTotal = 0;
      const eqRows = [];
      for (const eqReq of item.eqs) {
        if (equipments[eqReq.idx]) {
          const eq = equipments[eqReq.idx];
          const qty = Math.min(eqReq.qty, Math.max(1, eq.stock));
          const subtotal = Number(eq.price_per_session) * qty;
          eqTotal += subtotal;
          eqRows.push({ equipmentId: eq.id, qty, subtotal });
        }
      }

      const totalPrice = Number(studio.price_per_hour) * item.duration + eqTotal;

      const [bookingRes] = await connection.execute(
        `INSERT INTO bookings
         (user_id, studio_id, booking_date, start_time, end_time, duration_hours, total_price, status, payment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, studio.id, bookingDate, item.start, endTime, item.duration, totalPrice, item.status, item.pay]
      );

      const bookingId = bookingRes.insertId;
      for (const eqRow of eqRows) {
        await connection.execute(
          'INSERT INTO booking_equipments (booking_id, equipment_id, quantity, subtotal) VALUES (?, ?, ?, ?)',
          [bookingId, eqRow.equipmentId, eqRow.qty, eqRow.subtotal]
        );
      }
    }

    await connection.commit();
    console.log('15 data dummy booking beserta 5 akun pelanggan dummy berhasil ditambahkan.');
  } catch (error) {
    await connection.rollback();
    console.error('Gagal menambahkan data dummy:', error.message);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedDummy();
