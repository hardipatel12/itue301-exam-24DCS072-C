import { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function NavBar() {
  const { isAuthenticated, user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <span className="brand-mark" aria-hidden="true">+</span>
        <span>MediSlot Clinic</span>
      </Link>

      <div className="navbar-links">
        {isAuthenticated ? (
          <>
            {user?.role === 'patient' && (
              <>
                <Link to="/book">Book Appointment</Link>
                <Link to="/appointments">My Appointments</Link>
              </>
            )}
            {(user?.role === 'doctor' || user?.role === 'admin') && (
              <Link to="/doctor">Doctor Panel</Link>
            )}
            <span className="navbar-user">
              {user?.name} ({user?.role})
            </span>
            <button type="button" className="btn btn-nav-logout" onClick={handleLogout}>
              Logout
            </button>
          </>
        ) : (
          <Link to="/login">Login</Link>
        )}
      </div>
    </nav>
  );
}
