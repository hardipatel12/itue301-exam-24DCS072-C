const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { ALLOWED_TIME_SLOTS } = require('../utils/appointmentHelpers');

/**
 * Validates appointment booking payload before any database access.
 * Checks ObjectId validity, past dates, allowed time slots, visit type, and reason.
 */
function validateAppointment(req, res, next) {
  const { doctorId, appointmentDate, timeSlot, visitType, reason } = req.body;
  const errors = [];

  if (!doctorId || !mongoose.Types.ObjectId.isValid(String(doctorId))) {
    errors.push('Valid doctorId is required.');
  }

  if (!appointmentDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(appointmentDate).trim())) {
    errors.push('appointmentDate is required in YYYY-MM-DD format.');
  } else {
    const parsed = new Date(`${String(appointmentDate).trim()}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      errors.push('appointmentDate is invalid.');
    } else {
      const todayUtc = new Date();
      todayUtc.setUTCHours(0, 0, 0, 0);
      if (parsed < todayUtc) {
        errors.push('appointmentDate cannot be in the past.');
      }
    }
  }

  const normalizedSlot = typeof timeSlot === 'string' ? timeSlot.trim() : '';
  if (!ALLOWED_TIME_SLOTS.includes(normalizedSlot)) {
    errors.push(`timeSlot must be one of the allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}.`);
  }

  if (!visitType || !['in-person', 'video'].includes(visitType)) {
    errors.push('visitType must be either "in-person" or "video".');
  }

  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
  if (trimmedReason.length < 3 || trimmedReason.length > 500) {
    errors.push('reason must be between 3 and 500 characters.');
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join(' '), 400));
  }

  req.body.timeSlot = normalizedSlot;
  req.body.appointmentDate = String(appointmentDate).trim();
  req.body.reason = trimmedReason;
  next();
}

module.exports = validateAppointment;
