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
    <div className="card appointment-card">
      <div className="appointment-header">
        <div className="appointment-id">
          <span className="appointment-number">{appointmentNumber}</span>
          {visitType === 'video' && <span className="tag-video">VIDEO</span>}
        </div>
        <span className={`badge badge-${status}`}>{status}</span>
      </div>

      <div className="appointment-meta">
        <div className="meta-item">
          <span className="meta-label">Doctor</span>
          <span className="meta-value">
            {doc?.name || 'N/A'}
            {doc?.specialization ? ` (${doc.specialization})` : ''}
          </span>
        </div>
        {pat?.name && (
          <div className="meta-item">
            <span className="meta-label">Patient</span>
            <span className="meta-value">{pat.name}</span>
          </div>
        )}
        <div className="meta-item">
          <span className="meta-label">Date</span>
          <span className="meta-value">{formatDateDDMMYYYY(appointmentDate)}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Time Slot</span>
          <span className="meta-value">{timeSlot}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Visit Type</span>
          <span className="meta-value">{visitType}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Fee</span>
          <span className="meta-value">₹{fee}</span>
        </div>
      </div>

      <p className="appointment-reason">
        <strong>Reason:</strong> {reason}
      </p>

      {(status === 'booked' && typeof onCancel === 'function') || children ? (
        <div className="appointment-actions">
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
      ) : null}
    </div>
  );
}
