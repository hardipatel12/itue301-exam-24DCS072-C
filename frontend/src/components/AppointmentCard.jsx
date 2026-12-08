function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function AppointmentCard({
  appointment,
  onCancel,
  cancellingId,
  children,
}) {
  const {
    _id,
    appointmentNumber,
    doctorId,
    doctor,
    patientId,
    patient,
    appointmentDate,
    timeSlot,
    visitType,
    status,
    reason,
    fee,
  } = appointment;

  const doc = doctorId || doctor;
  const pat = patientId || patient;

  return (
    <div className="card">
      <div className="appointment-header">
        <div>
          <strong>{appointmentNumber}</strong>{' '}
          {visitType === 'video' && <span className="tag-video">VIDEO</span>}
        </div>
        <span className={`badge badge-${status}`}>{status}</span>
      </div>

      <div className="appointment-meta">
        <div>
          <strong>Doctor:</strong> {doc?.name || 'N/A'}
          {doc?.specialization ? ` (${doc.specialization})` : ''}
        </div>
        {pat?.name && (
          <div>
            <strong>Patient:</strong> {pat.name}
          </div>
        )}
        <div>
          <strong>Date:</strong> {formatDateDDMMYYYY(appointmentDate)}
        </div>
        <div>
          <strong>Time Slot:</strong> {timeSlot}
        </div>
        <div>
          <strong>Visit Type:</strong> {visitType}
        </div>
        <div>
          <strong>Fee:</strong> ₹{fee}
        </div>
      </div>

      <p style={{ margin: '0.5rem 0' }}>
        <strong>Reason:</strong> {reason}
      </p>

      {status === 'booked' && typeof onCancel === 'function' && (
        <button
          type="button"
          className="btn btn-danger"
          disabled={cancellingId === _id}
          onClick={() => onCancel(_id)}
        >
          {cancellingId === _id ? 'Cancelling...' : 'Cancel'}
        </button>
      )}

      {children}
    </div>
  );
}
