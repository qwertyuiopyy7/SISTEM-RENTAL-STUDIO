// Rute API JSON
const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { isLoggedIn } = require('../middleware/auth');

router.get('/availability', isLoggedIn, bookingController.getAvailability);

module.exports = router;
