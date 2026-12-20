import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

function normalizeUser(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw.user && typeof raw.user === 'object' ? raw.user : raw;
  return candidate.username || candidate.role ? candidate : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('glazid_token');
    const savedUser = localStorage.getItem('glazid_user');
    
    if (token && savedUser) {
      try {
        const parsed = normalizeUser(JSON.parse(savedUser));
        if (parsed) {
          setUser(parsed);
        }
        // Verify token is still valid and sync latest flat UserResponse
        const response = await authAPI.me();
        const freshUser = normalizeUser(response.data);
        setUser(freshUser);
        localStorage.setItem('glazid_user', JSON.stringify(freshUser));
      } catch {
        localStorage.removeItem('glazid_token');
        localStorage.removeItem('glazid_user');
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  // Keep open tabs in sync when another tab logs out or switches account/role.
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key !== 'glazid_token' && e.key !== 'glazid_user' && e.key !== null) {
        return;
      }
      const nextToken = localStorage.getItem('glazid_token');
      const nextSavedUser = localStorage.getItem('glazid_user');
      if (!nextToken || !nextSavedUser) {
        setUser(null);
        return;
      }
      try {
        const parsed = normalizeUser(JSON.parse(nextSavedUser));
        setUser((prev) => {
          const prevKey = prev ? `${prev.id || ''}:${prev.username || ''}:${prev.role || ''}` : '';
          const nextKey = parsed ? `${parsed.id || ''}:${parsed.username || ''}:${parsed.role || ''}` : '';
          if (prevKey === nextKey) return prev;
          return parsed;
        });
      } catch {
        setUser(null);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = async (username, password) => {
    const response = await authAPI.login(username, password);
    const { token, user: nestedUser, ...rest } = response.data || {};
    const userData = normalizeUser(nestedUser || rest);
    localStorage.setItem('glazid_token', token);
    localStorage.setItem('glazid_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('glazid_token');
    localStorage.removeItem('glazid_user');
    setUser(null);
  };

  const normalizedRole = String(user?.role || '').toUpperCase();
  const isOwner = normalizedRole === 'OWNER';
  const isStaff = normalizedRole === 'STAFF';

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isOwner, isStaff }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
