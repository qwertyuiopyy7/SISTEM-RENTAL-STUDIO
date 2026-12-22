// Controller studio untuk tampilan pelanggan/pengguna login
const pool = require('../config/db');

// Menampilkan daftar studio yang berstatus active
exports.index = async (req, res) => {
  try {
    const [studios] = await pool.execute(
      "SELECT id, name, description, facilities, capacity, price_per_hour, status FROM studios WHERE status = 'active' ORDER BY price_per_hour ASC"
    );
    const [equipments] = await pool.execute(
      'SELECT id, name, price_per_session, stock FROM equipments WHERE stock > 0 ORDER BY name ASC'
    );

    res.render('studios/index', {
      title: 'Daftar Studio Musik',
      studios,
      equipments
    });
  } catch (error) {
    console.error('Error mengambil daftar studio:', error);
    req.flash('error', 'Gagal memuat daftar studio.');
    res.render('studios/index', {
      title: 'Daftar Studio Musik',
      studios: [],
      equipments: []
    });
  }
};
