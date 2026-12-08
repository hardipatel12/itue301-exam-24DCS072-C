import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import AppointmentCard from '../components/AppointmentCard';

export default function MyAppointmentsPage() {
  const { token, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [visitTypeFilter, setVisitTypeFilter] = useState('all');
  const [cancellingId, setCancellingId] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAppointments() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest('/api/v1/appointments/my', { token });
        if (!active) return;
        setAppointments(res.data || []);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/login');
          return;
        }
        setError(err.message || 'Failed to load appointments.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAppointments();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  async function handleCancel(appointmentId) {
    setError('');
    setCancellingId(appointmentId);
    try {
      const res = await apiRequest(`/api/v1/appointments/${appointmentId}/cancel`, {
        method: 'PATCH',
        token,
      });
      // Update state directly without refetching
      setAppointments((prev) =>
        prev.map((item) => (item._id === appointmentId ? res.data : item))
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to cancel appointment.');
    } finally {
      setCancellingId('');
    }
  }

  // Combined client-side status + visit-type filters
  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'all' || appt.status === statusFilter;
    const matchesVisitType = visitTypeFilter === 'all' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">My Appointments</h2>
          <p className="page-subtitle">
            View upcoming and past visits, filter by status or visit type, and manage bookings.
          </p>
        </div>
        {!loading && !error && (
          <span className="count-pill">{filteredAppointments.length} shown</span>
        )}
      </div>

      <div className="card filters-row">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="statusFilter">Filter by Status</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="booked">Booked</option>
            <option value="checked-in">Checked-In</option>
            <option value="in-consultation">In-Consultation</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="visitTypeFilter">Filter by Visit Type</label>
          <select
            id="visitTypeFilter"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            <option value="all">All Visit Types</option>
            <option value="in-person">In-Person</option>
            <option value="video">Video</option>
          </select>
        </div>
      </div>

      {loading && (
        <div className="loading-state">
          <span className="loading-spinner" aria-hidden="true" />
          <span>Loading your appointments...</span>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && filteredAppointments.length === 0 && (
        <div className="card empty-state">No appointments match the selected filters.</div>
      )}

      {!loading &&
        filteredAppointments.map((appt) => (
          <AppointmentCard
            key={appt._id}
            appointment={appt}
            onCancel={handleCancel}
            cancellingId={cancellingId}
          />
        ))}
    </div>
  );
}
