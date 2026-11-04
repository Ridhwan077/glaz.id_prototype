import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('glazid_token');
    const savedUser = localStorage.getItem('glazid_user');
    
    if (token && savedUser) {
      try {
        setUser(JSON.parse(savedUser));
        // Verify token is still valid
        const response = await authAPI.me();
        const freshUser = response.data;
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

  const login = async (username, password) => {
    const response = await authAPI.login(username, password);
    const { token, ...userData } = response.data;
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

  const isOwner = user?.role === 'OWNER';
  const isStaff = user?.role === 'STAFF';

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
