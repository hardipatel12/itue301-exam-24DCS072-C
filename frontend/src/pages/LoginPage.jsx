import { useContext, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, user, login, register } = useContext(AuthContext);
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={user?.role === 'doctor' ? '/doctor' : '/appointments'} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let loggedUser;
      if (mode === 'login') {
        loggedUser = await login(email, password);
      } else {
        loggedUser = await register({ name, email, password, phone });
      }
      navigate(loggedUser.role === 'doctor' ? '/doctor' : '/appointments');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail) {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  }

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div className="auth-header">
          <h2>{mode === 'login' ? 'Sign In to MediSlot' : 'Patient Registration'}</h2>
          <p className="auth-subtitle">
            {mode === 'login'
              ? 'Access your clinic appointments and consultations.'
              : 'Create a patient account to book clinic or video visits.'}
          </p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'auth-tab-active' : 'auth-tab-inactive'}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'auth-tab-active' : 'auth-tab-inactive'}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register (Patient)
          </button>
        </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        {mode === 'register' && (
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              placeholder="Aarav Mehta"
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="patient@medislot.com"
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            placeholder="Minimum 6 characters"
          />
        </div>

        {mode === 'register' && (
          <div className="form-group">
            <label htmlFor="phone">Phone (Optional)</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
          {submitting ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create Account'}
        </button>
      </form>

      <div className="demo-box">
        <strong>Seeded Demo Accounts:</strong>
        <div className="demo-actions">
          <button type="button" className="btn btn-outline" onClick={() => fillDemo('patient@medislot.com')}>
            Fill Patient
          </button>
          <button type="button" className="btn btn-outline" onClick={() => fillDemo('dr.sharma@medislot.com')}>
            Fill Doctor (Dr. Sharma)
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
