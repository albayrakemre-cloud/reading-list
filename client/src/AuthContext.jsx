import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as authApi from './api/auth.js';
import { setToken, setUnauthorizedHandler } from './api/request.js';

const AuthContext = createContext(null);
const STORAGE_KEY = 'session';

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const { token, user } = JSON.parse(raw);
      if (typeof token === 'string' && user) {
        setToken(token);
        return { token, user };
      }
    }
  } catch {
  }
  return { token: null, user: null };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);
  const navigate = useNavigate();

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem(STORAGE_KEY);
    setSession({ token: null, user: null });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      navigate('/login', { replace: true, state: { message: 'Your session has expired' } });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout, navigate]);

  const login = useCallback(async (email, password) => {
    const { token, user } = await authApi.login(email, password);
    setToken(token);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    setSession({ token, user });
  }, []);

  const register = useCallback(async (email, password) => {
    await authApi.register(email, password);
    await login(email, password);
  }, [login]);

  const value = useMemo(
    () => ({ user: session.user, token: session.token, login, register, logout }),
    [session, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}