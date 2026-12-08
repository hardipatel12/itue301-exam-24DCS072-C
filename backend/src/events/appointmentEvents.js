const EventEmitter = require('events');

const appointmentEvents = new EventEmitter();

// Asynchronous 2-second reminder listener; never awaited by HTTP handlers
appointmentEvents.on('appointment.booked', (payload) => {
  setTimeout(() => {
    console.log(
      `[REMINDER] Appointment ${payload.appointmentNumber} for patient ${payload.patientEmail} ` +
        `with ${payload.doctorName} on ${payload.dateLabel} at ${payload.timeSlot} (${payload.visitType}) scheduled.`
    );
  }, 2000);
});

module.exports = appointmentEvents;
