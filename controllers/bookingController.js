// Controller booking pelanggan & API ketersediaan jadwal
const pool = require('../config/db');

// Helper: dapatkan tanggal hari ini format YYYY-MM-DD sesuai waktu lokal server
function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

// Helper: konversi HH:MM ke total menit sejak 00:00
function parseTimeToMinutes(timeStr) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

// Helper: konversi total menit ke format HH:MM:00
function formatMinutesToSqlTime(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${minutes}:00`;
}

function getAvailableStock(stock, reservedQuantity) {
  return Math.max(0, Number(stock) - Number(reservedQuantity));
}

// Tampilkan form booking baru
exports.showNewBooking = async (req, res) => {
  try {
    const [studios] = await pool.execute(
      "SELECT id, name, facilities, capacity, price_per_hour FROM studios WHERE status = 'active' ORDER BY price_per_hour ASC"
    );
    const [equipments] = await pool.execute(
      'SELECT id, name, price_per_session, stock FROM equipments ORDER BY name ASC'
    );

    const selectedStudioId = req.query.studio_id ? Number(req.query.studio_id) : (studios[0]?.id || '');
    const today = getTodayLocalDate();

    res.render('bookings/new', {
      title: 'Buat Booking Baru',
      studios,
      equipments,
      selectedStudioId,
      today
    });
  } catch (error) {
    console.error('Error tampilkan form booking:', error);
    req.flash('error', 'Gagal memuat form booking.');
    res.redirect('/studios');
  }
};

// Proses simpan booking baru dalam transaksi MySQL
exports.createBooking = async (req, res) => {
  const studioId = Number(req.body.studio_id);
  const bookingDate = (req.body.booking_date || '').trim();
  const startTimeRaw = (req.body.start_time || '').trim();
  const durationHours = Number(req.body.duration_hours);
  const redirectBackUrl = studioId ? `/bookings/new?studio_id=${studioId}` : '/bookings/new';

  // Validasi dasar input
  if (!Number.isInteger(studioId) || studioId < 1 || !bookingDate || !startTimeRaw || !Number.isInteger(durationHours)) {
    req.flash('error', 'Studio, tanggal, jam mulai, dan durasi wajib diisi.');
    return res.redirect(redirectBackUrl);
  }

  // Validasi format tanggal & tidak boleh lampau
  if (!isValidDate(bookingDate)) {
    req.flash('error', 'Format tanggal booking tidak valid.');
    return res.redirect(redirectBackUrl);
  }

  const today = getTodayLocalDate();
  if (bookingDate < today) {
    req.flash('error', 'Tanggal booking tidak boleh di masa lampau.');
    return res.redirect(redirectBackUrl);
  }

  // Validasi durasi 1 - 8 jam
  if (durationHours < 1 || durationHours > 8) {
    req.flash('error', 'Durasi sewa harus antara 1 hingga 8 jam.');
    return res.redirect(redirectBackUrl);
  }

  // Validasi jam operasional 09:00 - 23:00
  const startMinutes = parseTimeToMinutes(startTimeRaw);
  if (startMinutes === null) {
    req.flash('error', 'Format jam mulai tidak valid (gunakan format HH:MM).');
    return res.redirect(redirectBackUrl);
  }

  const openMinutes = 9 * 60;  // 09:00
  const closeMinutes = 23 * 60; // 23:00
  const endMinutes = startMinutes + durationHours * 60;

  if (startMinutes < openMinutes || endMinutes > closeMinutes) {
    req.flash('error', 'Jam booking harus berada dalam jam operasional studio (09:00 - 23:00).');
    return res.redirect(redirectBackUrl);
  }

  const startTimeSql = formatMinutesToSqlTime(startMinutes);
  const endTimeSql = formatMinutesToSqlTime(endMinutes);

  // Parse alat tambahan yang dipilih
  const rawEquipments = req.body.equipments && typeof req.body.equipments === 'object' ? req.body.equipments : {};
  const selectedEquipmentItems = [];
  for (const [eqIdStr, qtyStr] of Object.entries(rawEquipments)) {
    const eqId = Number(eqIdStr);
    const qty = Number(qtyStr);
    if (Number.isInteger(eqId) && eqId > 0 && qtyStr !== '' && qty > 0) {
      if (!Number.isInteger(qty) || qty < 1) {
        req.flash('error', 'Jumlah alat harus berupa bilangan bulat positif.');
        return res.redirect(redirectBackUrl);
      }
      selectedEquipmentItems.push({ equipmentId: eqId, quantity: qty });
    }
  }

  const connection = await pool.getConnection();
  const bookingLock = `booking:${studioId}:${bookingDate}`;
  let lockAcquired = false;
  try {
    const [lockRows] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [bookingLock]);
    if (lockRows[0].acquired !== 1) {
      req.flash('error', 'Permintaan booking sedang diproses. Silakan coba lagi.');
      return res.redirect(redirectBackUrl);
    }
    lockAcquired = true;
    await connection.beginTransaction();

    // 1. Pastikan studio ada dan aktif
    const [studioRows] = await connection.execute(
      "SELECT id, name, price_per_hour, status FROM studios WHERE id = ? AND status = 'active'",
      [studioId]
    );
    if (studioRows.length === 0) {
      await connection.rollback();
      req.flash('error', 'Studio tidak ditemukan atau sedang tidak aktif.');
      return res.redirect('/bookings/new');
    }
    const studio = studioRows[0];

    // 2. Cek bentrok jadwal pada studio & tanggal yang sama (status pending / confirmed)
    // Kondisi irisannya: start_baru < end_lama AND end_baru > start_lama
    const [conflicts] = await connection.execute(
      `SELECT id, start_time, end_time FROM bookings
       WHERE studio_id = ?
         AND booking_date = ?
         AND status IN ('pending', 'confirmed')
         AND start_time < ?
         AND end_time > ?
       FOR UPDATE`,
      [studioId, bookingDate, endTimeSql, startTimeSql]
    );

    if (conflicts.length > 0) {
      await connection.rollback();
      const firstConflict = conflicts[0];
      req.flash(
        'error',
        `Jadwal bentrok dengan booking lain pada ${firstConflict.start_time.slice(0, 5)} - ${firstConflict.end_time.slice(0, 5)}. Silakan pilih jam lain.`
      );
      return res.redirect(redirectBackUrl);
    }

    // 3. Validasi stok alat dan hitung subtotal alat
    let equipmentTotal = 0;
    const preparedEquipmentRows = [];

    if (selectedEquipmentItems.length > 0) {
      const eqIds = selectedEquipmentItems.map((item) => item.equipmentId);
      const placeholders = eqIds.map(() => '?').join(',');
      const [dbEquipments] = await connection.execute(
        `SELECT id, name, price_per_session, stock
         FROM equipments
         WHERE id IN (${placeholders})
         ORDER BY id ASC
         FOR UPDATE`,
        eqIds
      );
      const [reservedEquipments] = await connection.execute(
        `SELECT be.equipment_id, COALESCE(SUM(be.quantity), 0) AS reserved_quantity
         FROM booking_equipments be
         JOIN bookings b ON b.id = be.booking_id
         WHERE be.equipment_id IN (${placeholders})
           AND b.booking_date = ?
           AND b.status IN ('pending', 'confirmed')
           AND b.start_time < ?
           AND b.end_time > ?
         GROUP BY be.equipment_id`,
        [...eqIds, bookingDate, endTimeSql, startTimeSql]
      );

      const eqMap = new Map(dbEquipments.map((e) => [e.id, e]));
      const reservedMap = new Map(reservedEquipments.map((e) => [e.equipment_id, Number(e.reserved_quantity)]));

      for (const item of selectedEquipmentItems) {
        const eq = eqMap.get(item.equipmentId);
        if (!eq) {
          await connection.rollback();
          req.flash('error', 'Salah satu alat yang dipilih tidak ditemukan.');
          return res.redirect(redirectBackUrl);
        }

        const availableStock = getAvailableStock(eq.stock, reservedMap.get(eq.id) || 0);
        if (item.quantity > availableStock) {
          await connection.rollback();
          req.flash('error', `Stok "${eq.name}" tidak mencukupi pada jadwal ini (tersedia: ${availableStock}, diminta: ${item.quantity}).`);
          return res.redirect(redirectBackUrl);
        }

        const subtotal = Number(eq.price_per_session) * item.quantity;
        equipmentTotal += subtotal;
        preparedEquipmentRows.push({
          equipmentId: eq.id,
          quantity: item.quantity,
          subtotal
        });
      }
    }

    // 4. Hitung total biaya dan simpan booking
    const studioTotal = Number(studio.price_per_hour) * durationHours;
    const totalPrice = studioTotal + equipmentTotal;

    const [bookingResult] = await connection.execute(
      `INSERT INTO bookings
       (user_id, studio_id, booking_date, start_time, end_time, duration_hours, total_price, status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid')`,
      [req.session.user.id, studioId, bookingDate, startTimeSql, endTimeSql, durationHours, totalPrice]
    );

    const bookingId = bookingResult.insertId;

    // 5. Simpan detail alat tambahan ke tabel pivot booking_equipments
    for (const eqRow of preparedEquipmentRows) {
      await connection.execute(
        'INSERT INTO booking_equipments (booking_id, equipment_id, quantity, subtotal) VALUES (?, ?, ?, ?)',
        [bookingId, eqRow.equipmentId, eqRow.quantity, eqRow.subtotal]
      );
    }

    await connection.commit();
    req.flash('success', `Booking #${bookingId} berhasil dibuat! Total biaya: Rp ${totalPrice.toLocaleString('id-ID')}.`);
    return res.redirect('/bookings/my');
  } catch (error) {
    await connection.rollback();
    console.error('Error buat booking:', error);
    req.flash('error', 'Terjadi kesalahan saat menyimpan booking.');
    return res.redirect(redirectBackUrl);
  } finally {
    if (lockAcquired) {
      await connection.execute('SELECT RELEASE_LOCK(?)', [bookingLock]);
    }
    connection.release();
  }
};

// Riwayat booking milik pelanggan yang sedang login
exports.myBookings = async (req, res) => {
  try {
    const [bookings] = await pool.execute(
      `SELECT b.*, s.name AS studio_name, s.price_per_hour
       FROM bookings b
       JOIN studios s ON b.studio_id = s.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.session.user.id]
    );

    if (bookings.length > 0) {
      const bookingIds = bookings.map((b) => b.id);
      const placeholders = bookingIds.map(() => '?').join(',');
      const [eqRows] = await pool.execute(
        `SELECT be.booking_id, be.quantity, be.subtotal, e.name AS equipment_name
         FROM booking_equipments be
         JOIN equipments e ON be.equipment_id = e.id
         WHERE be.booking_id IN (${placeholders})`,
        bookingIds
      );

      const eqMap = {};
      for (const row of eqRows) {
        if (!eqMap[row.booking_id]) eqMap[row.booking_id] = [];
        eqMap[row.booking_id].push(row);
      }

      for (const booking of bookings) {
        booking.equipments = eqMap[booking.id] || [];
      }
    }

    res.render('bookings/my', {
      title: 'Riwayat Booking Saya',
      bookings
    });
  } catch (error) {
    console.error('Error riwayat booking:', error);
    req.flash('error', 'Gagal memuat riwayat booking.');
    res.render('bookings/my', { title: 'Riwayat Booking Saya', bookings: [] });
  }
};

// Batalkan booking milik pelanggan (hanya jika status pending)
exports.cancelBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const [rows] = await pool.execute(
      'SELECT id, user_id, status FROM bookings WHERE id = ?',
      [bookingId]
    );

    if (rows.length === 0 || rows[0].user_id !== req.session.user.id) {
      req.flash('error', 'Booking tidak ditemukan.');
      return res.redirect('/bookings/my');
    }

    if (rows[0].status !== 'pending') {
      req.flash('error', 'Hanya booking berstatus pending yang dapat dibatalkan.');
      return res.redirect('/bookings/my');
    }

    await pool.execute("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [bookingId]);
    req.flash('success', `Booking #${bookingId} berhasil dibatalkan.`);
    return res.redirect('/bookings/my');
  } catch (error) {
    console.error('Error batalkan booking:', error);
    req.flash('error', 'Gagal membatalkan booking.');
    return res.redirect('/bookings/my');
  }
};

// Endpoint JSON: cek slot jadwal yang sudah terpakai
exports.getAvailability = async (req, res) => {
  try {
    const studioId = Number(req.query.studio_id);
    const date = (req.query.date || '').trim();

    if (!Number.isInteger(studioId) || studioId < 1 || !isValidDate(date)) {
      return res.status(400).json({ error: 'Parameter studio_id dan date (YYYY-MM-DD) wajib valid.' });
    }

    const [slots] = await pool.execute(
      `SELECT id, start_time, end_time, status
       FROM bookings
       WHERE studio_id = ?
         AND booking_date = ?
         AND status IN ('pending', 'confirmed')
       ORDER BY start_time ASC`,
      [studioId, date]
    );

    return res.json({
      studio_id: studioId,
      date,
      booked_slots: slots.map((s) => ({
        start_time: s.start_time.slice(0, 5),
        end_time: s.end_time.slice(0, 5),
        status: s.status
      }))
    });
  } catch (error) {
    console.error('Error API availability:', error);
    return res.status(500).json({ error: 'Gagal memeriksa ketersediaan jadwal.' });
  }
};

exports.__test = { getAvailableStock, isValidDate, parseTimeToMinutes };
