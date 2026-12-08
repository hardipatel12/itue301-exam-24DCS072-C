const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const AppError = require('../utils/AppError');
const appointmentEvents = require('../events/appointmentEvents');
const {
  ALLOWED_STATUS_TRANSITIONS,
  normalizeDateUTC,
  formatDDMMYYYY,
  calculateFee,
  generateAppointmentNumber,
} = require('../utils/appointmentHelpers');

/**
 * GET /api/v1/appointments/my
 * Returns authenticated patient's appointments, populating doctorId with name and specialization.
 */
async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .populate('doctorId', 'name specialization')
      .sort({ appointmentDate: 1, timeSlot: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/appointments
 * Returns appointments assigned to the authenticated doctor (or all for admin).
 */
async function getDoctorAppointments(req, res, next) {
  try {
    const query = {};
    let doctorProfile = null;

    if (req.user.role === 'doctor') {
      doctorProfile = await Doctor.findOne({ user: req.user.id }).lean();
      if (!doctorProfile) {
        return next(new AppError('Doctor profile not found for this account.', 404));
      }
      query.doctorId = doctorProfile._id;
    }

    const appointments = await Appointment.find(query)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone')
      .sort({ appointmentDate: 1, timeSlot: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: appointments.length,
      doctor: doctorProfile,
      data: appointments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/appointments
 * Books a new appointment with conflict detection, server-side fee calculation,
 * generated appointment number, and non-blocking 2-second reminder event.
 */
async function createAppointment(req, res, next) {
  try {
    const { doctorId, appointmentDate, timeSlot, visitType, reason } = req.body;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return next(new AppError('Selected doctor does not exist.', 404));
    }

    if (!doctor.isAvailable) {
      return next(new AppError('Selected doctor is currently unavailable for bookings.', 400));
    }

    if (!doctor.availableSlots.includes(timeSlot)) {
      return next(
        new AppError(
          `Time slot ${timeSlot} is not offered by ${doctor.name}. Available slots: ${doctor.availableSlots.join(', ')}`,
          400
        )
      );
    }

    const normalizedDate = normalizeDateUTC(appointmentDate);

    // Doctor slot conflict detection
    const doctorConflict = await Appointment.findOne({
      doctorId: doctor._id,
      appointmentDate: normalizedDate,
      timeSlot,
      status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] },
    }).lean();

    if (doctorConflict) {
      return next(
        new AppError(
          `Slot ${timeSlot} on ${formatDDMMYYYY(normalizedDate)} is already booked for ${doctor.name}.`,
          409
        )
      );
    }

    // Patient double-booking conflict detection
    const patientConflict = await Appointment.findOne({
      patientId: req.user.id,
      appointmentDate: normalizedDate,
      timeSlot,
      status: { $in: ['booked', 'checked-in', 'in-consultation'] },
    }).lean();

    if (patientConflict) {
      return next(
        new AppError(
          `You already have an active appointment at ${timeSlot} on ${formatDDMMYYYY(normalizedDate)}.`,
          409
        )
      );
    }

    const fee = calculateFee(doctor.consultationFee, visitType);
    const appointmentNumber = generateAppointmentNumber(normalizedDate);

    const created = await Appointment.create({
      appointmentNumber,
      patientId: req.user.id,
      doctorId: doctor._id,
      appointmentDate: normalizedDate,
      timeSlot,
      visitType,
      status: 'booked',
      reason,
      fee,
    });

    const populated = await Appointment.findById(created._id)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone')
      .lean();

    // Emit async reminder event without awaiting
    appointmentEvents.emit('appointment.booked', {
      appointmentNumber,
      patientEmail: req.user.email,
      doctorName: doctor.name,
      dateLabel: formatDDMMYYYY(normalizedDate),
      timeSlot,
      visitType,
    });

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Patient cancels own booked appointment (403 for different owner, 400 unless status is booked).
 */
async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found.', 404));
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return next(new AppError('You are not authorized to cancel this appointment.', 403));
    }

    if (appointment.status !== 'booked') {
      return next(
        new AppError(
          `Only appointments with status "booked" can be cancelled (current status: "${appointment.status}").`,
          400
        )
      );
    }

    appointment.status = 'cancelled';
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone')
      .lean();

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/status
 * Sequential transitions only: booked -> checked-in -> in-consultation -> completed.
 */
async function updateAppointmentStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!status) {
      return next(new AppError('Target status is required.', 400));
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found.', 404));
    }

    if (req.user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ user: req.user.id }).select('_id').lean();
      if (!doctorProfile || appointment.doctorId.toString() !== doctorProfile._id.toString()) {
        return next(new AppError('You can only update status for your own appointments.', 403));
      }
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[appointment.status] || [];
    if (!allowedNext.includes(status)) {
      return next(
        new AppError(
          `Invalid status transition from "${appointment.status}" to "${status}". Allowed next: ${
            allowedNext.length ? allowedNext.join(', ') : 'none (terminal state)'
          }.`,
          400
        )
      );
    }

    appointment.status = status;
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone')
      .lean();

    res.status(200).json({
      success: true,
      message: `Appointment status updated to "${status}".`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyAppointments,
  getDoctorAppointments,
  createAppointment,
  cancelAppointment,
  updateAppointmentStatus,
};
