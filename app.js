// Entry point aplikasi Express Rental Studio Musik
require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const methodOverride = require('method-override');

const authRoutes = require('./routes/auth');
const studioRoutes = require('./routes/studios');
const bookingRoutes = require('./routes/bookings');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET wajib diatur di environment.');
}

// Konfigurasi view engine EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware parsing body, method override, dan static files
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Konfigurasi session & flash message
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 24 // 1 hari
    }
  })
);
app.use(flash());

app.use((req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const token = req.body?._csrf;
    const expectedToken = req.session.csrfToken;
    if (!token || token.length !== expectedToken.length || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expectedToken))) {
      return res.status(403).send('Permintaan tidak valid. Muat ulang halaman lalu coba lagi.');
    }
  }

  return next();
});

// Variabel global untuk seluruh template EJS
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.currentPath = req.path;
  res.locals.formatRupiah = (angka) => {
    const num = Number(angka) || 0;
    return 'Rp ' + num.toLocaleString('id-ID');
  };
  next();
});

// Rute utama: arahkan sesuai status login dan role
app.get('/', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  if (req.session.user.role === 'admin') {
    return res.redirect('/admin');
  }
  return res.redirect('/studios');
});

// Daftarkan semua modul rute
app.use('/', authRoutes);
app.use('/studios', studioRoutes);
app.use('/bookings', bookingRoutes);
app.use('/admin', adminRoutes);
app.use('/api', apiRoutes);

// Handler 404
app.use((req, res) => {
  res.status(404).render('404', { title: 'Halaman Tidak Ditemukan' });
});

// Handler error umum
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).send('Terjadi kesalahan pada server.');
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server Rental Studio Musik berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
