import { createContext, useState } from 'react';
import { apiRequest } from '../api/client';

export const AuthContext = createContext(null);

const TOKEN_KEY = 'medislot_token';
const USER_KEY = 'medislot_user';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  function saveAuth(newToken, newUser) {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
  }

  async function login(email, password) {
    const res = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    saveAuth(res.token, res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await apiRequest('/api/v1/auth/register', {
      method: 'POST',
      body: payload,
    });
    saveAuth(res.token, res.user);
    return res.user;
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
