import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { apiRequest } from '../api/client';

function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

export default function BookAppointmentPage() {
  const { token, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(getTodayDateString);
  const [timeSlot, setTimeSlot] = useState('');
  const [visitType, setVisitType] = useState('in-person');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchDoctors() {
      setLoadingDoctors(true);
      setError('');
      try {
        const res = await apiRequest('/api/v1/doctors');
        if (!active) return;
        const list = res.data || [];
        setDoctors(list);
        const firstAvailable = list.find((d) => d.isAvailable) || list[0];
        if (firstAvailable) {
          setDoctorId(firstAvailable._id);
          setTimeSlot(firstAvailable.availableSlots?.[0] || '');
        }
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load doctors.');
      } finally {
        if (active) setLoadingDoctors(false);
      }
    }

    fetchDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Fee calculated directly during render (video = 80% rounded to nearest rupee)
  const selectedDoctor = doctors.find((d) => d._id === doctorId) || null;
  const calculatedFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  function handleDoctorChange(newDoctorId) {
    setDoctorId(newDoctorId);
    const doc = doctors.find((d) => d._id === newDoctorId);
    setTimeSlot(doc?.availableSlots?.[0] || '');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await apiRequest('/api/v1/appointments', {
        method: 'POST',
        token,
        body: {
          doctorId,
          appointmentDate,
          timeSlot,
          visitType,
          reason,
        },
      });
      const doctorName = res.data.doctorId?.name || res.data.doctor?.name || 'Doctor';
      setSuccessMsg(
        `Booked ${res.data.appointmentNumber} with ${doctorName} — Fee: ₹${res.data.fee}`
      );
      setReason('');
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      setError(err.message || 'Could not book appointment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Book Appointment</h2>
          <p className="page-subtitle">
            Select a specialist, choose your preferred slot, and review your consultation fee.
          </p>
        </div>
      </div>

      <div className="card">
        {loadingDoctors && (
          <div className="loading-state">
            <span className="loading-spinner" aria-hidden="true" />
            <span>Loading available doctors...</span>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        {successMsg && <div className="alert alert-success">{successMsg}</div>}

        {!loadingDoctors && doctors.length === 0 && (
          <div className="empty-state">No doctors are currently registered in the clinic.</div>
        )}

        {!loadingDoctors && doctors.length > 0 && (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="doctor">Doctor</label>
              <select
                id="doctor"
                value={doctorId}
                onChange={(e) => handleDoctorChange(e.target.value)}
                required
              >
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id} disabled={!doc.isAvailable}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="appointmentDate">Appointment Date</label>
                <input
                  id="appointmentDate"
                  type="date"
                  min={getTodayDateString()}
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="timeSlot">Time Slot</label>
                <select
                  id="timeSlot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  required
                >
                  {(selectedDoctor?.availableSlots || []).map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="visitType">Visit Type</label>
              <select
                id="visitType"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
                required
              >
                <option value="in-person">In-Person Consultation (100%)</option>
                <option value="video">Video Consultation (80% fee)</option>
              </select>
            </div>

            <div className="fee-box">
              <div>
                <span className="fee-label">Calculated Payable Fee</span>
                {visitType === 'video' && selectedDoctor && (
                  <span className="fee-note">
                    20% video discount applied on ₹{selectedDoctor.consultationFee}
                  </span>
                )}
              </div>
              <span className="fee-amount">₹{calculatedFee}</span>
            </div>

            <div className="form-group">
              <label htmlFor="reason">Reason for Visit</label>
              <textarea
                id="reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={3}
                maxLength={500}
                placeholder="Describe symptoms or consultation purpose..."
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !selectedDoctor?.isAvailable}
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
