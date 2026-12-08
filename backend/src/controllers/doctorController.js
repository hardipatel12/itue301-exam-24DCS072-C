const Doctor = require('../models/Doctor');
const doctorCache = require('../config/cache');
const AppError = require('../utils/AppError');

const DOCTORS_CACHE_KEY = 'doctors:all';

function applyDoctorQueryFilters(doctors, query) {
  let result = doctors;
  if (query.specialization) {
    result = result.filter((doc) => doc.specialization === query.specialization);
  }
  if (query.available === 'true') {
    result = result.filter((doc) => doc.isAvailable === true);
  } else if (query.available === 'false') {
    result = result.filter((doc) => doc.isAvailable === false);
  }
  return result;
}

/**
 * GET /api/v1/doctors
 * Uses a single shared NodeCache instance and key 'doctors:all' (60s TTL).
 */
async function getDoctors(req, res, next) {
  try {
    const start = process.hrtime.bigint();
    const cachedDoctors = doctorCache.get(DOCTORS_CACHE_KEY);

    if (cachedDoctors !== undefined) {
      const filtered = applyDoctorQueryFilters(cachedDoctors, req.query);
      const elapsedMs = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(2);
      res.set('X-Cache', 'HIT');
      res.set('X-Response-Time', `${elapsedMs}ms`);
      return res.status(200).json({
        success: true,
        count: filtered.length,
        data: filtered,
      });
    }

    const allDoctors = await Doctor.find({}).sort({ name: 1 }).lean();
    doctorCache.set(DOCTORS_CACHE_KEY, allDoctors);

    const filtered = applyDoctorQueryFilters(allDoctors, req.query);
    const elapsedMs = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(2);
    res.set('X-Cache', 'MISS');
    res.set('X-Response-Time', `${elapsedMs}ms`);

    res.status(200).json({
      success: true,
      count: filtered.length,
      data: filtered,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/doctors/:id
 * Updates doctor availability and invalidates 'doctors:all' cache.
 */
async function updateDoctorAvailability(req, res, next) {
  try {
    const { isAvailable, availableSlots } = req.body;
    const doctor = await Doctor.findById(req.params.id);

    if (!doctor) {
      return next(new AppError('Doctor not found.', 404));
    }

    if (req.user.role === 'doctor' && doctor.user?.toString() !== req.user.id) {
      return next(new AppError('You can only update your own availability.', 403));
    }

    if (typeof isAvailable === 'boolean') {
      doctor.isAvailable = isAvailable;
    }
    if (Array.isArray(availableSlots) && availableSlots.length > 0) {
      doctor.availableSlots = availableSlots;
    }

    if (typeof isAvailable !== 'boolean' && !Array.isArray(availableSlots)) {
      return next(new AppError('Provide isAvailable (boolean) or availableSlots (array).', 400));
    }

    await doctor.save();
    doctorCache.del(DOCTORS_CACHE_KEY);

    res.status(200).json({
      success: true,
      message: 'Doctor availability updated and cache invalidated.',
      data: doctor,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDoctors, updateDoctorAvailability };
