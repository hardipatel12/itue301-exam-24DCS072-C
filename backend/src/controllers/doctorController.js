const Doctor = require('../models/Doctor');
const doctorCache = require('../config/cache');
const AppError = require('../utils/AppError');

/**
 * GET /api/v1/doctors
 * Cached via node-cache (60s TTL) with X-Cache: HIT|MISS header.
 */
async function getDoctors(req, res, next) {
  try {
    const start = process.hrtime.bigint();
    const filter = {};
    if (req.query.specialization) {
      filter.specialization = req.query.specialization;
    }
    if (req.query.available === 'true') {
      filter.isAvailable = true;
    } else if (req.query.available === 'false') {
      filter.isAvailable = false;
    }

    const cacheKey = `doctors:${JSON.stringify(filter)}`;
    const cached = doctorCache.get(cacheKey);

    if (cached) {
      const elapsedMs = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(2);
      res.set('X-Cache', 'HIT');
      res.set('X-Response-Time', `${elapsedMs}ms`);
      return res.status(200).json({
        success: true,
        count: cached.length,
        data: cached,
      });
    }

    const doctors = await Doctor.find(filter).sort({ name: 1 }).lean();
    doctorCache.set(cacheKey, doctors);

    const elapsedMs = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(2);
    res.set('X-Cache', 'MISS');
    res.set('X-Response-Time', `${elapsedMs}ms`);

    res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/doctors/:id
 * Updates doctor availability and invalidates the doctors cache.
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
    doctorCache.flushAll();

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
