require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { seedDatabase } = require('./seedData');

async function runSeed() {
  try {
    await connectDB();
    const { doctors } = await seedDatabase({ reset: true });
    console.log(`Successfully seeded ${doctors.length} doctors and demo accounts:`);
    console.log('  Patient login: patient@medislot.com / Password123!');
    console.log('  Doctor login:  dr.sharma@medislot.com / Password123!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

runSeed();
