// Middleware autentikasi dan otorisasi berbasis role

// Memastikan pengguna sudah login
function isLoggedIn(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  req.flash('error', 'Silakan login terlebih dahulu.');
  return res.redirect('/login');
}

// Memastikan pengguna memiliki role admin
function isAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  req.flash('error', 'Akses ditolak. Halaman ini khusus untuk admin.');
  return res.redirect('/studios');
}

// Memastikan pengguna memiliki role customer
function isCustomer(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'customer') {
    return next();
  }
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    req.flash('error', 'Halaman ini khusus untuk pelanggan.');
    return res.redirect('/admin');
  }
  req.flash('error', 'Silakan login sebagai pelanggan terlebih dahulu.');
  return res.redirect('/login');
}

// Mengarahkan pengguna yang sudah login agar tidak membuka halaman login/register lagi
function isGuest(req, res, next) {
  if (req.session && req.session.user) {
    if (req.session.user.role === 'admin') {
      return res.redirect('/admin');
    }
    return res.redirect('/studios');
  }
  return next();
}

module.exports = {
  isLoggedIn,
  isAdmin,
  isCustomer,
  isGuest
};
