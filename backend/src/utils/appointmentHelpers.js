const crypto = require('crypto');

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
];

const ALLOWED_STATUS_TRANSITIONS = {
  booked: ['checked-in'],
  'checked-in': ['in-consultation'],
  'in-consultation': ['completed'],
  completed: [],
  cancelled: [],
};

/**
 * Parse YYYY-MM-DD into a Date normalized to midnight UTC.
 */
function normalizeDateUTC(dateStr) {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Format Date as DD/MM/YYYY in UTC.
 */
function formatDDMMYYYY(date) {
  const d = new Date(date);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Server-side fee calculation: video visits are 80% rounded to nearest rupee.
 */
function calculateFee(consultationFee, visitType) {
  if (visitType === 'video') {
    return Math.round(consultationFee * 0.8);
  }
  return Math.round(consultationFee);
}

/**
 * Generate a unique appointment number e.g. MS-20261208-A3F9.
 */
function generateAppointmentNumber(date = new Date()) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MS-${yyyy}${mm}${dd}-${suffix}`;
}

module.exports = {
  ALLOWED_TIME_SLOTS,
  ALLOWED_STATUS_TRANSITIONS,
  normalizeDateUTC,
  formatDDMMYYYY,
  calculateFee,
  generateAppointmentNumber,
};
