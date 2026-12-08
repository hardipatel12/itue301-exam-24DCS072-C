const mongoose = require('mongoose');

const SPECIALIZATIONS = [
  'Cardiology',
  'Dermatology',
  'General Medicine',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
];

const doctorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
      minlength: [2, 'Doctor name must be at least 2 characters'],
    },
    email: {
      type: String,
      required: [true, 'Doctor email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      enum: {
        values: SPECIALIZATIONS,
        message: `Specialization must be one of: ${SPECIALIZATIONS.join(', ')}`,
      },
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
    },
    experienceYears: {
      type: Number,
      required: [true, 'Experience years is required'],
      min: [0, 'Experience years cannot be negative'],
    },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: [0, 'Consultation fee cannot be negative'],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    availableSlots: {
      type: [String],
      default: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '16:00'],
      validate: {
        validator: (slots) => Array.isArray(slots) && slots.length > 0,
        message: 'Doctor must have at least one available slot',
      },
    },
  },
  {
    timestamps: true,
    collection: 'Doctor',
  }
);

doctorSchema.index({ specialization: 1, isAvailable: 1 });
doctorSchema.index({ user: 1 });

module.exports = mongoose.model('Doctor', doctorSchema, 'Doctor');
