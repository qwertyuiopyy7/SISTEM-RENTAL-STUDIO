// Rute panel admin (dilindungi isLoggedIn dan isAdmin)
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isLoggedIn, isAdmin } = require('../middleware/auth');

router.use(isLoggedIn, isAdmin);

// Dashboard
router.get('/', adminController.dashboard);

// CRUD Studio
router.get('/studios', adminController.listStudios);
router.get('/studios/new', adminController.showCreateStudio);
router.post('/studios', adminController.createStudio);
router.get('/studios/:id/edit', adminController.showEditStudio);
router.post('/studios/:id', adminController.updateStudio);
router.post('/studios/:id/delete', adminController.deleteStudio);

// CRUD Alat
router.get('/equipments', adminController.listEquipments);
router.get('/equipments/new', adminController.showCreateEquipment);
router.post('/equipments', adminController.createEquipment);
router.get('/equipments/:id/edit', adminController.showEditEquipment);
router.post('/equipments/:id', adminController.updateEquipment);
router.post('/equipments/:id/delete', adminController.deleteEquipment);

// Manajemen Booking
router.get('/bookings', adminController.listBookings);
router.post('/bookings/:id/status', adminController.updateBookingStatus);
router.post('/bookings/:id/pay', adminController.markBookingPaid);

module.exports = router;
