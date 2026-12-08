const mongoose = require('mongoose');

const VISIT_TYPES = ['in-person', 'video'];
const APPOINTMENT_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNumber: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient reference is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor reference is required'],
    },
    appointmentDate: {
      type: Date,
      required: [true, 'Appointment date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      trim: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Time slot must be in HH:MM 24-hour format'],
    },
    visitType: {
      type: String,
      required: [true, 'Visit type is required'],
      enum: {
        values: VISIT_TYPES,
        message: 'Visit type must be in-person or video',
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: APPOINTMENT_STATUSES,
        message: `Status must be one of: ${APPOINTMENT_STATUSES.join(', ')}`,
      },
      default: 'booked',
    },
    reason: {
      type: String,
      required: [true, 'Reason for visit is required'],
      trim: true,
      minlength: [3, 'Reason must be at least 3 characters'],
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: [0, 'Fee cannot be negative'],
    },
  },
  {
    timestamps: true,
    collection: 'Appointment',
  }
);

appointmentSchema.index({ patientId: 1, appointmentDate: -1 });
appointmentSchema.index(
  { doctorId: 1, appointmentDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] },
    },
  }
);

module.exports = mongoose.model('Appointment', appointmentSchema, 'Appointment');
