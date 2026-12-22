// Controller admin: dashboard, CRUD studio, CRUD alat, dan manajemen booking
const pool = require('../config/db');

// Dashboard admin: ringkasan statistik
exports.dashboard = async (req, res) => {
  try {
    const [[totalBookingsRow]] = await pool.execute('SELECT COUNT(*) AS total FROM bookings');
    const [[todayBookingsRow]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM bookings WHERE booking_date = CURDATE()'
    );
    const [[revenueRow]] = await pool.execute(
      "SELECT COALESCE(SUM(total_price), 0) AS total FROM bookings WHERE payment_status = 'paid' AND status != 'cancelled'"
    );
    const [[studiosRow]] = await pool.execute('SELECT COUNT(*) AS total FROM studios');

    const [recentBookings] = await pool.execute(
      `SELECT b.id, b.booking_date, b.start_time, b.end_time, b.total_price, b.status, b.payment_status,
              u.name AS customer_name, s.name AS studio_name
       FROM bookings b
       JOIN users u ON b.user_id = u.id
       JOIN studios s ON b.studio_id = s.id
       ORDER BY b.created_at DESC
       LIMIT 5`
    );

    // Data grafik 1: Tren booking & pendapatan per tanggal
    const [dailyStats] = await pool.execute(
      `SELECT booking_date,
              COUNT(*) AS total_bookings,
              COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN total_price ELSE 0 END), 0) AS revenue
       FROM bookings
       GROUP BY booking_date
       ORDER BY booking_date ASC
       LIMIT 10`
    );

    // Data grafik 2: Distribusi status booking
    const [statusStats] = await pool.execute(
      'SELECT status, COUNT(*) AS total FROM bookings GROUP BY status'
    );

    // Data grafik 3: Performa per studio
    const [studioStats] = await pool.execute(
      `SELECT s.name,
              COUNT(b.id) AS total_bookings,
              COALESCE(SUM(CASE WHEN b.payment_status = 'paid' AND b.status != 'cancelled' THEN b.total_price ELSE 0 END), 0) AS revenue
       FROM studios s
       LEFT JOIN bookings b ON s.id = b.studio_id
       GROUP BY s.id, s.name
       ORDER BY total_bookings DESC, s.id ASC`
    );

    res.render('admin/dashboard', {
      title: 'Dashboard Admin',
      stats: {
        totalBookings: totalBookingsRow.total,
        todayBookings: todayBookingsRow.total,
        totalRevenue: Number(revenueRow.total),
        totalStudios: studiosRow.total
      },
      recentBookings,
      charts: {
        daily: dailyStats.map((d) => ({
          date: d.booking_date,
          bookings: Number(d.total_bookings),
          revenue: Number(d.revenue)
        })),
        statuses: statusStats.map((s) => ({
          status: s.status,
          total: Number(s.total)
        })),
        studios: studioStats.map((st) => ({
          name: st.name,
          bookings: Number(st.total_bookings),
          revenue: Number(st.revenue)
        }))
      }
    });
  } catch (error) {
    console.error('Error dashboard admin:', error);
    req.flash('error', 'Gagal memuat data dashboard.');
    res.render('admin/dashboard', {
      title: 'Dashboard Admin',
      stats: { totalBookings: 0, todayBookings: 0, totalRevenue: 0, totalStudios: 0 },
      recentBookings: [],
      charts: { daily: [], statuses: [], studios: [] }
    });
  }
};

// ================= CRUD STUDIO =================

exports.listStudios = async (req, res) => {
  try {
    const [studios] = await pool.execute('SELECT * FROM studios ORDER BY id DESC');
    res.render('admin/studios', { title: 'Kelola Studio', studios });
  } catch (error) {
    console.error('Error list studio admin:', error);
    req.flash('error', 'Gagal memuat data studio.');
    res.redirect('/admin');
  }
};

exports.showCreateStudio = (req, res) => {
  res.render('admin/studio-form', {
    title: 'Tambah Studio',
    studio: null,
    formAction: '/admin/studios'
  });
};

exports.createStudio = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const description = (req.body.description || '').trim();
    const facilities = (req.body.facilities || '').trim();
    const capacity = Number(req.body.capacity);
    const pricePerHour = Number(req.body.price_per_hour);
    const status = req.body.status === 'inactive' ? 'inactive' : 'active';

    if (!name || !Number.isInteger(capacity) || capacity < 1 || Number.isNaN(pricePerHour) || pricePerHour < 0) {
      req.flash('error', 'Nama studio, kapasitas (minimal 1), dan harga per jam yang valid wajib diisi.');
      return res.redirect('/admin/studios/new');
    }

    await pool.execute(
      'INSERT INTO studios (name, description, facilities, capacity, price_per_hour, status) VALUES (?, ?, ?, ?, ?, ?)',
      [name, description || null, facilities || null, capacity, pricePerHour, status]
    );

    req.flash('success', 'Studio berhasil ditambahkan.');
    return res.redirect('/admin/studios');
  } catch (error) {
    console.error('Error tambah studio:', error);
    req.flash('error', 'Gagal menambahkan studio.');
    return res.redirect('/admin/studios/new');
  }
};

exports.showEditStudio = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM studios WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      req.flash('error', 'Studio tidak ditemukan.');
      return res.redirect('/admin/studios');
    }
    return res.render('admin/studio-form', {
      title: 'Edit Studio',
      studio: rows[0],
      formAction: `/admin/studios/${rows[0].id}`
    });
  } catch (error) {
    console.error('Error ambil data edit studio:', error);
    req.flash('error', 'Gagal memuat data studio.');
    return res.redirect('/admin/studios');
  }
};

exports.updateStudio = async (req, res) => {
  try {
    const studioId = req.params.id;
    const name = (req.body.name || '').trim();
    const description = (req.body.description || '').trim();
    const facilities = (req.body.facilities || '').trim();
    const capacity = Number(req.body.capacity);
    const pricePerHour = Number(req.body.price_per_hour);
    const status = req.body.status === 'inactive' ? 'inactive' : 'active';

    if (!name || !Number.isInteger(capacity) || capacity < 1 || Number.isNaN(pricePerHour) || pricePerHour < 0) {
      req.flash('error', 'Data studio tidak valid. Periksa kembali nama, kapasitas, dan harga.');
      return res.redirect(`/admin/studios/${studioId}/edit`);
    }

    const [result] = await pool.execute(
      'UPDATE studios SET name = ?, description = ?, facilities = ?, capacity = ?, price_per_hour = ?, status = ? WHERE id = ?',
      [name, description || null, facilities || null, capacity, pricePerHour, status, studioId]
    );

    if (result.affectedRows === 0) {
      req.flash('error', 'Studio tidak ditemukan.');
      return res.redirect('/admin/studios');
    }

    req.flash('success', 'Data studio berhasil diperbarui.');
    return res.redirect('/admin/studios');
  } catch (error) {
    console.error('Error update studio:', error);
    req.flash('error', 'Gagal memperbarui data studio.');
    return res.redirect('/admin/studios');
  }
};

exports.deleteStudio = async (req, res) => {
  try {
    const studioId = req.params.id;
    // Cek apakah studio sudah pernah digunakan pada tabel bookings
    const [[bookingCount]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM bookings WHERE studio_id = ?',
      [studioId]
    );

    if (bookingCount.total > 0) {
      // Sesuai aturan bisnis: studio yang sudah dipakai booking tidak dihapus permanen, ubah jadi inactive
      await pool.execute("UPDATE studios SET status = 'inactive' WHERE id = ?", [studioId]);
      req.flash('success', 'Studio sudah memiliki riwayat booking sehingga statusnya diubah menjadi inactive.');
      return res.redirect('/admin/studios');
    }

    await pool.execute('DELETE FROM studios WHERE id = ?', [studioId]);
    req.flash('success', 'Studio berhasil dihapus.');
    return res.redirect('/admin/studios');
  } catch (error) {
    console.error('Error hapus studio:', error);
    req.flash('error', 'Gagal menghapus studio.');
    return res.redirect('/admin/studios');
  }
};

// ================= CRUD ALAT =================

exports.listEquipments = async (req, res) => {
  try {
    const [equipments] = await pool.execute('SELECT * FROM equipments ORDER BY id DESC');
    res.render('admin/equipments', { title: 'Kelola Alat Musik', equipments });
  } catch (error) {
    console.error('Error list alat:', error);
    req.flash('error', 'Gagal memuat data alat.');
    res.redirect('/admin');
  }
};

exports.showCreateEquipment = (req, res) => {
  res.render('admin/equipment-form', {
    title: 'Tambah Alat',
    equipment: null,
    formAction: '/admin/equipments'
  });
};

exports.createEquipment = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const pricePerSession = Number(req.body.price_per_session);
    const stock = Number(req.body.stock);

    if (!name || Number.isNaN(pricePerSession) || pricePerSession < 0 || !Number.isInteger(stock) || stock < 0) {
      req.flash('error', 'Nama alat, harga sewa, dan stok (minimal 0) wajib diisi dengan benar.');
      return res.redirect('/admin/equipments/new');
    }

    await pool.execute(
      'INSERT INTO equipments (name, price_per_session, stock) VALUES (?, ?, ?)',
      [name, pricePerSession, stock]
    );

    req.flash('success', 'Alat berhasil ditambahkan.');
    return res.redirect('/admin/equipments');
  } catch (error) {
    console.error('Error tambah alat:', error);
    req.flash('error', 'Gagal menambahkan alat.');
    return res.redirect('/admin/equipments/new');
  }
};

exports.showEditEquipment = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM equipments WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      req.flash('error', 'Alat tidak ditemukan.');
      return res.redirect('/admin/equipments');
    }
    return res.render('admin/equipment-form', {
      title: 'Edit Alat',
      equipment: rows[0],
      formAction: `/admin/equipments/${rows[0].id}`
    });
  } catch (error) {
    console.error('Error ambil data edit alat:', error);
    req.flash('error', 'Gagal memuat data alat.');
    return res.redirect('/admin/equipments');
  }
};

exports.updateEquipment = async (req, res) => {
  try {
    const equipmentId = req.params.id;
    const name = (req.body.name || '').trim();
    const pricePerSession = Number(req.body.price_per_session);
    const stock = Number(req.body.stock);

    if (!name || Number.isNaN(pricePerSession) || pricePerSession < 0 || !Number.isInteger(stock) || stock < 0) {
      req.flash('error', 'Data alat tidak valid. Periksa nama, harga sewa, dan stok.');
      return res.redirect(`/admin/equipments/${equipmentId}/edit`);
    }

    const [result] = await pool.execute(
      'UPDATE equipments SET name = ?, price_per_session = ?, stock = ? WHERE id = ?',
      [name, pricePerSession, stock, equipmentId]
    );

    if (result.affectedRows === 0) {
      req.flash('error', 'Alat tidak ditemukan.');
      return res.redirect('/admin/equipments');
    }

    req.flash('success', 'Data alat berhasil diperbarui.');
    return res.redirect('/admin/equipments');
  } catch (error) {
    console.error('Error update alat:', error);
    req.flash('error', 'Gagal memperbarui data alat.');
    return res.redirect('/admin/equipments');
  }
};

exports.deleteEquipment = async (req, res) => {
  try {
    const equipmentId = req.params.id;
    const [[usageCount]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM booking_equipments WHERE equipment_id = ?',
      [equipmentId]
    );

    if (usageCount.total > 0) {
      // Sesuai aturan bisnis: alat yang sudah dipakai booking tidak dihapus permanen
      req.flash('error', 'Alat tidak dapat dihapus karena sudah pernah digunakan dalam booking. Ubah stok menjadi 0 jika tidak tersedia.');
      return res.redirect('/admin/equipments');
    }

    await pool.execute('DELETE FROM equipments WHERE id = ?', [equipmentId]);
    req.flash('success', 'Alat berhasil dihapus.');
    return res.redirect('/admin/equipments');
  } catch (error) {
    console.error('Error hapus alat:', error);
    req.flash('error', 'Gagal menghapus alat.');
    return res.redirect('/admin/equipments');
  }
};

// ================= MANAJEMEN BOOKING =================

exports.listBookings = async (req, res) => {
  try {
    const searchQuery = (req.query.q || '').trim();
    const statusFilter = (req.query.status || '').trim();
    const paymentFilter = (req.query.payment || '').trim();
    const studioFilter = (req.query.studio_id || '').trim();
    const dateFilter = (req.query.date || '').trim();
    const sortFilter = (req.query.sort || 'schedule_desc').trim();

    let query = `
      SELECT b.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
             s.name AS studio_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN studios s ON b.studio_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (searchQuery) {
      const cleanedId = searchQuery.replace(/^#/, '');
      if (/^\d+$/.test(cleanedId)) {
        query += ' AND (b.id = ? OR u.name LIKE ? OR u.email LIKE ?)';
        params.push(Number(cleanedId), `%${searchQuery}%`, `%${searchQuery}%`);
      } else {
        query += ' AND (u.name LIKE ? OR u.email LIKE ?)';
        params.push(`%${searchQuery}%`, `%${searchQuery}%`);
      }
    }

    if (statusFilter && ['pending', 'confirmed', 'completed', 'cancelled'].includes(statusFilter)) {
      query += ' AND b.status = ?';
      params.push(statusFilter);
    }

    if (paymentFilter && ['paid', 'unpaid'].includes(paymentFilter)) {
      query += ' AND b.payment_status = ?';
      params.push(paymentFilter);
    }

    if (studioFilter && /^\d+$/.test(studioFilter)) {
      query += ' AND b.studio_id = ?';
      params.push(Number(studioFilter));
    }

    if (dateFilter) {
      query += ' AND b.booking_date = ?';
      params.push(dateFilter);
    }

    const orderMap = {
      schedule_desc: 'b.booking_date DESC, b.start_time DESC',
      schedule_asc: 'b.booking_date ASC, b.start_time ASC',
      newest: 'b.created_at DESC',
      total_desc: 'b.total_price DESC'
    };
    query += ` ORDER BY ${orderMap[sortFilter] || orderMap.schedule_desc}`;

    const [bookings] = await pool.execute(query, params);
    const [studios] = await pool.execute('SELECT id, name FROM studios ORDER BY name ASC');

    // Ambil daftar alat per booking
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

    // Ringkasan dari hasil filter
    const summary = bookings.reduce(
      (acc, b) => {
        if (b.status !== 'cancelled') {
          if (b.payment_status === 'paid') acc.paidTotal += Number(b.total_price);
          else acc.unpaidTotal += Number(b.total_price);
        }
        return acc;
      },
      { count: bookings.length, paidTotal: 0, unpaidTotal: 0 }
    );

    res.render('admin/bookings', {
      title: 'Kelola Booking',
      bookings,
      studios,
      summary,
      filters: {
        q: searchQuery,
        status: statusFilter,
        payment: paymentFilter,
        studio_id: studioFilter,
        date: dateFilter,
        sort: sortFilter
      }
    });
  } catch (error) {
    console.error('Error list booking admin:', error);
    req.flash('error', 'Gagal memuat daftar booking.');
    res.redirect('/admin');
  }
};

exports.updateBookingStatus = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const nextStatus = (req.body.status || '').trim();
    const allowedTransitions = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['completed', 'cancelled'],
      completed: [],
      cancelled: []
    };

    const [rows] = await pool.execute('SELECT id, status FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) {
      req.flash('error', 'Booking tidak ditemukan.');
      return res.redirect('/admin/bookings');
    }

    const currentStatus = rows[0].status;
    if (!allowedTransitions[currentStatus] || !allowedTransitions[currentStatus].includes(nextStatus)) {
      req.flash('error', `Status tidak dapat diubah dari "${currentStatus}" ke "${nextStatus}".`);
      return res.redirect('/admin/bookings');
    }

    await pool.execute('UPDATE bookings SET status = ? WHERE id = ?', [nextStatus, bookingId]);
    req.flash('success', `Status booking #${bookingId} berhasil diubah menjadi ${nextStatus}.`);
    return res.redirect('/admin/bookings');
  } catch (error) {
    console.error('Error ubah status booking:', error);
    req.flash('error', 'Gagal mengubah status booking.');
    return res.redirect('/admin/bookings');
  }
};

exports.markBookingPaid = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const [rows] = await pool.execute('SELECT id, status, payment_status FROM bookings WHERE id = ?', [bookingId]);

    if (rows.length === 0) {
      req.flash('error', 'Booking tidak ditemukan.');
      return res.redirect('/admin/bookings');
    }

    if (rows[0].status === 'cancelled') {
      req.flash('error', 'Booking yang sudah dibatalkan tidak dapat ditandai lunas.');
      return res.redirect('/admin/bookings');
    }

    if (rows[0].payment_status === 'paid') {
      req.flash('error', 'Booking ini sudah berstatus paid.');
      return res.redirect('/admin/bookings');
    }

    await pool.execute("UPDATE bookings SET payment_status = 'paid' WHERE id = ?", [bookingId]);
    req.flash('success', `Pembayaran booking #${bookingId} berhasil ditandai lunas (paid).`);
    return res.redirect('/admin/bookings');
  } catch (error) {
    console.error('Error tandai paid:', error);
    req.flash('error', 'Gagal menandai pembayaran.');
    return res.redirect('/admin/bookings');
  }
};
