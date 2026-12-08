const express = require('express');
const {
  getMyAppointments,
  getDoctorAppointments,
  createAppointment,
  cancelAppointment,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');

const router = express.Router();

router.use(authGuard);

router.get('/my', authorize('patient'), getMyAppointments);
router.get('/', authorize('doctor', 'admin'), getDoctorAppointments);
router.post('/', authorize('patient'), validateAppointment, createAppointment);
router.patch('/:id/cancel', authorize('patient'), cancelAppointment);
router.patch('/:id/status', authorize('doctor', 'admin'), updateAppointmentStatus);

module.exports = router;
