import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import AppointmentCard from '../components/AppointmentCard';

const SEQUENTIAL_ACTIONS = {
  booked: [
    { nextStatus: 'checked-in', label: 'Check In', className: 'btn-primary' },
  ],
  'checked-in': [
    { nextStatus: 'in-consultation', label: 'Start Consultation', className: 'btn-warning' },
  ],
  'in-consultation': [
    { nextStatus: 'completed', label: 'Mark Completed', className: 'btn-success' },
  ],
};

export default function DoctorPanel() {
  const { token, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchDoctorAppointments() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest('/api/v1/appointments', { token });
        if (!active) return;
        setAppointments(res.data || []);
        setDoctor(res.doctor || null);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/login');
          return;
        }
        setError(err.message || 'Failed to load doctor dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDoctorAppointments();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  async function handleToggleAvailability() {
    if (!doctor) return;
    setError('');
    setTogglingAvailability(true);
    try {
      const res = await apiRequest(`/api/v1/doctors/${doctor._id}`, {
        method: 'PATCH',
        token,
        body: { isAvailable: !doctor.isAvailable },
      });
      setDoctor(res.data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to update availability.');
    } finally {
      setTogglingAvailability(false);
    }
  }

  async function handleStatusChange(appointmentId, nextStatus) {
    setError('');
    setUpdatingId(appointmentId);
    try {
      const res = await apiRequest(`/api/v1/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });
      setAppointments((prev) =>
        prev.map((item) => (item._id === appointmentId ? res.data : item))
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to update appointment status.');
    } finally {
      setUpdatingId('');
    }
  }

  return (
    <div>
      <h2>Doctor Panel</h2>

      {doctor && (
        <div
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <strong>{doctor.name}</strong> — {doctor.specialization}
            <div style={{ fontSize: '0.9rem', color: '#475569' }}>
              Status:{' '}
              <strong style={{ color: doctor.isAvailable ? '#166534' : '#991b1b' }}>
                {doctor.isAvailable ? 'Available for Booking' : 'Unavailable'}
              </strong>
            </div>
          </div>
          <button
            type="button"
            className={`btn ${doctor.isAvailable ? 'btn-danger' : 'btn-success'}`}
            disabled={togglingAvailability}
            onClick={handleToggleAvailability}
          >
            {togglingAvailability
              ? 'Updating...'
              : doctor.isAvailable
              ? 'Set Unavailable'
              : 'Set Available'}
          </button>
        </div>
      )}

      {loading && <div className="card">Loading doctor schedule...</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && appointments.length === 0 && (
        <div className="card">No appointments assigned yet.</div>
      )}

      {!loading &&
        appointments.map((appt) => {
          const actions = SEQUENTIAL_ACTIONS[appt.status] || [];
          return (
            <AppointmentCard key={appt._id} appointment={appt}>
              {actions.length > 0 && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {actions.map((action) => (
                    <button
                      key={action.nextStatus}
                      type="button"
                      className={`btn ${action.className}`}
                      disabled={updatingId === appt._id}
                      onClick={() => handleStatusChange(appt._id, action.nextStatus)}
                    >
                      {updatingId === appt._id ? 'Updating...' : action.label}
                    </button>
                  ))}
                </div>
              )}
            </AppointmentCard>
          );
        })}
    </div>
  );
}
