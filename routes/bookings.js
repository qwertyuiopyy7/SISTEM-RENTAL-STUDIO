// Rute booking pelanggan
const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { isLoggedIn, isCustomer } = require('../middleware/auth');

router.get('/new', isLoggedIn, isCustomer, bookingController.showNewBooking);
router.post('/new', isLoggedIn, isCustomer, bookingController.createBooking);
router.get('/my', isLoggedIn, isCustomer, bookingController.myBookings);
router.post('/:id/cancel', isLoggedIn, isCustomer, bookingController.cancelBooking);

module.exports = router;
