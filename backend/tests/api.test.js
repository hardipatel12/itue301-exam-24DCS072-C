const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_medislot';
process.env.JWT_EXPIRES_IN = '1d';
process.env.CACHE_TTL_SECONDS = '60';

const TEST_MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/medislot_test';

const app = require('../src/app');
const doctorCache = require('../src/config/cache');
const appointmentEvents = require('../src/events/appointmentEvents');
const { seedDatabase } = require('../src/seed/seedData');
const User = require('../src/models/User');
const Doctor = require('../src/models/Doctor');
const Appointment = require('../src/models/Appointment');

describe('MediSlot Set B API Audit Tests', () => {
  let patientToken;
  let otherPatientToken;
  let doctorToken;
  let doctors;
  let bookedAppointmentId;

  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await Appointment.deleteMany({});
    const seeded = await seedDatabase({ reset: true });
    doctors = seeded.doctors;
  });

  after(async () => {
    await Appointment.deleteMany({});
    await mongoose.disconnect();
  });

  it('uses exact Mongoose collection names: User, Doctor, Appointment', () => {
    assert.equal(User.collection.collectionName, 'User');
    assert.equal(Doctor.collection.collectionName, 'Doctor');
    assert.equal(Appointment.collection.collectionName, 'Appointment');
  });

  it('registers a patient, logs in patient & doctor, and enforces authGuard (401)', async () => {
    await User.deleteMany({ email: 'patient2@medislot.com' });

    const unauthRes = await request(app).get('/api/v1/appointments/my');
    assert.equal(unauthRes.status, 401);

    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Patient Two',
      email: 'patient2@medislot.com',
      password: 'Password123!',
      phone: '9999999999',
    });
    assert.equal(regRes.status, 201);
    assert.ok(regRes.body.token);
    otherPatientToken = regRes.body.token;

    const loginPatient = await request(app).post('/api/v1/auth/login').send({
      email: 'patient@medislot.com',
      password: 'Password123!',
    });
    assert.equal(loginPatient.status, 200);
    assert.equal(loginPatient.body.user.role, 'patient');
    patientToken = loginPatient.body.token;

    const loginDoctor = await request(app).post('/api/v1/auth/login').send({
      email: 'dr.sharma@medislot.com',
      password: 'Password123!',
    });
    assert.equal(loginDoctor.status, 200);
    assert.equal(loginDoctor.body.user.role, 'doctor');
    assert.ok(loginDoctor.body.user.doctorId);
    doctorToken = loginDoctor.body.token;
  });

  it('caches GET /api/v1/doctors under key "doctors:all" (MISS then HIT) with stdTTL=60 and invalidates only on PATCH /api/v1/doctors/:id', async () => {
    assert.equal(doctorCache.options.stdTTL, 60);
    doctorCache.flushAll();

    const missRes = await request(app).get('/api/v1/doctors');
    assert.equal(missRes.status, 200);
    assert.equal(missRes.headers['x-cache'], 'MISS');
    assert.ok(missRes.body.data.length >= 3);
    assert.deepEqual(doctorCache.keys(), ['doctors:all']);

    const hitRes = await request(app).get('/api/v1/doctors');
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.headers['x-cache'], 'HIT');

    const hitFilteredRes = await request(app).get('/api/v1/doctors?specialization=Cardiology');
    assert.equal(hitFilteredRes.status, 200);
    assert.equal(hitFilteredRes.headers['x-cache'], 'HIT');
    assert.equal(hitFilteredRes.body.data.length, 1);

    console.log(
      `[Cache Timing] MISS=${missRes.headers['x-response-time']}, HIT=${hitRes.headers['x-response-time']}`
    );

    const docId = doctors[0]._id.toString();

    // Patient must receive 403 on PATCH /api/v1/doctors/:id
    const forbiddenPatch = await request(app)
      .patch(`/api/v1/doctors/${docId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ isAvailable: false });
    assert.equal(forbiddenPatch.status, 403);

    const patchRes = await request(app)
      .patch(`/api/v1/doctors/${docId}`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ isAvailable: false });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.isAvailable, false);
    assert.deepEqual(doctorCache.keys(), []);

    const afterInvalidateRes = await request(app).get('/api/v1/doctors');
    assert.equal(afterInvalidateRes.status, 200);
    assert.equal(afterInvalidateRes.headers['x-cache'], 'MISS');

    const afterRewarmHit = await request(app).get('/api/v1/doctors');
    assert.equal(afterRewarmHit.status, 200);
    assert.equal(afterRewarmHit.headers['x-cache'], 'HIT');

    // Restore availability
    await request(app)
      .patch(`/api/v1/doctors/${docId}`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ isAvailable: true });
  });

  it('validateAppointment rejects invalid ObjectId, past date, disallowed timeSlot, and invalid visitType before DB access', async () => {
    const validDocId = doctors[0]._id.toString();

    const badId = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: 'not-an-object-id',
        appointmentDate: '2099-05-15',
        timeSlot: '10:00',
        visitType: 'video',
        reason: 'Checkup',
      });
    assert.equal(badId.status, 400);

    const pastDate = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: validDocId,
        appointmentDate: '2020-01-01',
        timeSlot: '10:00',
        visitType: 'video',
        reason: 'Checkup',
      });
    assert.equal(pastDate.status, 400);

    const disallowedSlot = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: validDocId,
        appointmentDate: '2099-05-15',
        timeSlot: '03:15',
        visitType: 'video',
        reason: 'Checkup',
      });
    assert.equal(disallowedSlot.status, 400);

    const badVisitType = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: validDocId,
        appointmentDate: '2099-05-15',
        timeSlot: '10:00',
        visitType: 'phone',
        reason: 'Checkup',
      });
    assert.equal(badVisitType.status, 400);
  });

  it('books video appointment with 80% fee, conflict detection, and non-blocking async reminder', async () => {
    const futureDate = '2099-05-15';
    const targetDoc = doctors[0]; // consultationFee = 799 -> 80% = 639

    let eventFired = false;
    appointmentEvents.once('appointment.booked', () => {
      eventFired = true;
    });

    const start = Date.now();
    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: targetDoc._id.toString(),
        appointmentDate: futureDate,
        timeSlot: '10:00',
        visitType: 'video',
        reason: 'Follow-up chest consultation',
      });
    const elapsed = Date.now() - start;

    assert.equal(bookRes.status, 201);
    assert.equal(eventFired, true);
    assert.ok(elapsed < 500, `POST response must not wait for 2s reminder (took ${elapsed}ms)`);
    assert.equal(bookRes.body.data.fee, Math.round(targetDoc.consultationFee * 0.8));
    assert.equal(bookRes.body.data.status, 'booked');
    assert.match(bookRes.body.data.appointmentNumber, /^MS-20990515-[A-F0-9]{4}$/);
    bookedAppointmentId = bookRes.body.data._id;

    // Doctor cannot book as patient
    const doctorBookForbidden = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        doctorId: targetDoc._id.toString(),
        appointmentDate: futureDate,
        timeSlot: '10:30',
        visitType: 'in-person',
        reason: 'Doctor trying to book',
      });
    assert.equal(doctorBookForbidden.status, 403);

    // Conflict detection (409)
    const conflictRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${otherPatientToken}`)
      .send({
        doctorId: targetDoc._id.toString(),
        appointmentDate: futureDate,
        timeSlot: '10:00',
        visitType: 'in-person',
        reason: 'Trying same slot',
      });
    assert.equal(conflictRes.status, 409);
  });

  it('GET /api/v1/appointments/my filters by req.user.id and populates doctorId with name and specialization', async () => {
    const doctorCallingMy = await request(app)
      .get('/api/v1/appointments/my')
      .set('Authorization', `Bearer ${doctorToken}`);
    assert.equal(doctorCallingMy.status, 403);

    const myRes = await request(app)
      .get('/api/v1/appointments/my')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data.length, 1);

    const doc = myRes.body.data[0].doctorId;
    assert.equal(doc.name, doctors[0].name);
    assert.equal(doc.specialization, doctors[0].specialization);
    assert.equal(doc.email, undefined);
    assert.equal(doc.consultationFee, undefined);

    const otherRes = await request(app)
      .get('/api/v1/appointments/my')
      .set('Authorization', `Bearer ${otherPatientToken}`);
    assert.equal(otherRes.status, 200);
    assert.equal(otherRes.body.data.length, 0);
  });

  it('enforces cancellation ownership (403), booked-only cancellation (400), and sequential transitions booked -> checked-in -> in-consultation -> completed', async () => {
    // Different owner cannot cancel -> 403
    const forbiddenCancel = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/cancel`)
      .set('Authorization', `Bearer ${otherPatientToken}`);
    assert.equal(forbiddenCancel.status, 403);

    // Patient cannot call status transition -> 403
    const patientStatus = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ status: 'checked-in' });
    assert.equal(patientStatus.status, 403);

    // Skipping transition booked -> in-consultation must fail -> 400
    const skipStep = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'in-consultation' });
    assert.equal(skipStep.status, 400);

    // Removed status 'confirmed' must fail -> 400
    const removedStatus = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'confirmed' });
    assert.equal(removedStatus.status, 400);

    // Step 1: booked -> checked-in
    const checkedInRes = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'checked-in' });
    assert.equal(checkedInRes.status, 200);
    assert.equal(checkedInRes.body.data.status, 'checked-in');

    // Patient cannot cancel once status is checked-in -> 400
    const cancelAfterCheckIn = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/cancel`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(cancelAfterCheckIn.status, 400);

    // Step 2: checked-in -> in-consultation
    const inConsultRes = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'in-consultation' });
    assert.equal(inConsultRes.status, 200);
    assert.equal(inConsultRes.body.data.status, 'in-consultation');

    // Step 3: in-consultation -> completed
    const completedRes = await request(app)
      .patch(`/api/v1/appointments/${bookedAppointmentId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'completed' });
    assert.equal(completedRes.status, 200);
    assert.equal(completedRes.body.data.status, 'completed');
  });

  it('allows owner patient to cancel a booked appointment and returns 404 for unknown routes', async () => {
    const book2 = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: doctors[1]._id.toString(),
        appointmentDate: '2099-06-20',
        timeSlot: '11:00',
        visitType: 'in-person',
        reason: 'Skin rash check',
      });
    assert.equal(book2.status, 201);
    assert.equal(book2.body.data.fee, doctors[1].consultationFee);

    const cancelRes = await request(app)
      .patch(`/api/v1/appointments/${book2.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, 'cancelled');

    // Cancelling again when status is 'cancelled' must return 400
    const cancelAgain = await request(app)
      .patch(`/api/v1/appointments/${book2.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(cancelAgain.status, 400);

    const notFound = await request(app).get('/api/v1/unknown-endpoint');
    assert.equal(notFound.status, 404);
  });
});
