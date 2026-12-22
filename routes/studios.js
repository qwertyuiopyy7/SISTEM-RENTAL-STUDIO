// Rute daftar studio
const express = require('express');
const router = express.Router();
const studioController = require('../controllers/studioController');
const { isLoggedIn } = require('../middleware/auth');

router.get('/', isLoggedIn, studioController.index);

module.exports = router;
