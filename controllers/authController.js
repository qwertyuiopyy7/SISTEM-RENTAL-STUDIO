// Controller autentikasi: registrasi, login, dan logout
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

// Tampilkan halaman registrasi
exports.showRegister = (req, res) => {
  res.render('auth/register', { title: 'Daftar Akun' });
};

// Proses registrasi pelanggan baru
exports.register = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const phone = (req.body.phone || '').trim();

    if (!name || !email || !password) {
      req.flash('error', 'Nama, email, dan password wajib diisi.');
      return res.redirect('/register');
    }

    if (password.length < 6) {
      req.flash('error', 'Password minimal 6 karakter.');
      return res.redirect('/register');
    }

    // Cek apakah email sudah terdaftar
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      req.flash('error', 'Email sudah terdaftar. Silakan gunakan email lain.');
      return res.redirect('/register');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.execute(
      'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, phone || null, 'customer']
    );

    req.flash('success', 'Registrasi berhasil! Silakan login.');
    return res.redirect('/login');
  } catch (error) {
    console.error('Error registrasi:', error);
    req.flash('error', 'Terjadi kesalahan saat registrasi.');
    return res.redirect('/register');
  }
};

// Tampilkan halaman login
exports.showLogin = (req, res) => {
  res.render('auth/login', { title: 'Login' });
};

// Proses login
exports.login = async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!email || !password) {
      req.flash('error', 'Email dan password wajib diisi.');
      return res.redirect('/login');
    }

    const [rows] = await pool.execute(
      'SELECT id, name, email, password, phone, role FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      req.flash('error', 'Email atau password salah.');
      return res.redirect('/login');
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      req.flash('error', 'Email atau password salah.');
      return res.redirect('/login');
    }

    req.session.regenerate((sessionError) => {
      if (sessionError) {
        console.error('Error regenerasi session:', sessionError);
        req.flash('error', 'Terjadi kesalahan saat login.');
        return res.redirect('/login');
      }

      req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      };
      req.flash('success', `Selamat datang, ${user.name}!`);
      return res.redirect(user.role === 'admin' ? '/admin' : '/studios');
    });
  } catch (error) {
    console.error('Error login:', error);
    req.flash('error', 'Terjadi kesalahan saat login.');
    return res.redirect('/login');
  }
};

// Proses logout
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Error logout:', err);
      return res.redirect('/');
    }
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
};
