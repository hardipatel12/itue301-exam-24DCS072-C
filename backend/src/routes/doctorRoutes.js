const express = require('express');
const { getDoctors, updateDoctorAvailability } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.get('/', getDoctors);
router.patch('/:id', authGuard, authorize('doctor', 'admin'), updateDoctorAvailability);

module.exports = router;
