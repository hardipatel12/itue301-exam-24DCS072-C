const User = require('../models/User');
const Doctor = require('../models/Doctor');

const SEED_DOCTORS = [
  {
    name: 'Dr. Ananya Sharma',
    email: 'dr.sharma@medislot.com',
    specialization: 'Cardiology',
    qualification: 'MD, DM Cardiology',
    experienceYears: 12,
    consultationFee: 799,
    isAvailable: true,
    availableSlots: ['09:00', '09:30', '10:00', '10:30', '14:00', '14:30', '15:00'],
  },
  {
    name: 'Dr. Rohan Verma',
    email: 'dr.verma@medislot.com',
    specialization: 'Dermatology',
    qualification: 'MBBS, MD Dermatology',
    experienceYears: 8,
    consultationFee: 550,
    isAvailable: true,
    availableSlots: ['10:00', '10:30', '11:00', '11:30', '16:00', '16:30'],
  },
  {
    name: 'Dr. Meera Nair',
    email: 'dr.nair@medislot.com',
    specialization: 'General Medicine',
    qualification: 'MBBS, MD General Medicine',
    experienceYears: 10,
    consultationFee: 400,
    isAvailable: true,
    availableSlots: ['09:00', '09:30', '11:00', '14:00', '15:00', '15:30', '17:00'],
  },
  {
    name: 'Dr. Vikram Patel',
    email: 'dr.patel@medislot.com',
    specialization: 'Pediatrics',
    qualification: 'MBBS, MD Pediatrics',
    experienceYears: 9,
    consultationFee: 500,
    isAvailable: true,
    availableSlots: ['09:30', '10:00', '11:30', '14:30', '15:30', '16:00'],
  },
];

const DEFAULT_DEMO_PASSWORD = 'Password123!';

/**
 * Seeds demo patient and 4 doctor accounts + Doctor documents.
 * Idempotent when reset=false (skips if doctors already exist).
 */
async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Doctor.deleteMany({});
    await User.deleteMany({
      email: {
        $in: ['patient@medislot.com', ...SEED_DOCTORS.map((d) => d.email)],
      },
    });
  }

  let patient = await User.findOne({ email: 'patient@medislot.com' });
  if (!patient) {
    patient = await User.create({
      name: 'Aarav Mehta',
      email: 'patient@medislot.com',
      password: DEFAULT_DEMO_PASSWORD,
      phone: '9876543210',
      role: 'patient',
    });
  }

  const seededDoctors = [];
  for (const docData of SEED_DOCTORS) {
    let doctorUser = await User.findOne({ email: docData.email });
    if (!doctorUser) {
      doctorUser = await User.create({
        name: docData.name,
        email: docData.email,
        password: DEFAULT_DEMO_PASSWORD,
        phone: '9800000000',
        role: 'doctor',
      });
    }

    let doctor = await Doctor.findOne({ email: docData.email });
    if (!doctor) {
      doctor = await Doctor.create({
        ...docData,
        user: doctorUser._id,
      });
    }
    seededDoctors.push(doctor);
  }

  return { patient, doctors: seededDoctors };
}

async function seedDatabaseIfEmpty() {
  const count = await Doctor.countDocuments();
  if (count === 0) {
    const result = await seedDatabase({ reset: false });
    console.log(`Seeded ${result.doctors.length} doctors and demo patient account.`);
  }
}

module.exports = { SEED_DOCTORS, seedDatabase, seedDatabaseIfEmpty };
