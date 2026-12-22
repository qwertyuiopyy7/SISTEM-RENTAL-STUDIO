// Rute autentikasi
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { isGuest, isLoggedIn } = require('../middleware/auth');

router.get('/register', isGuest, authController.showRegister);
router.post('/register', isGuest, authController.register);

router.get('/login', isGuest, authController.showLogin);
router.post('/login', isGuest, authController.login);

router.post('/logout', isLoggedIn, authController.logout);

module.exports = router;
