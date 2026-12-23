import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface UserProfile {
  id: number;
  username: string;
  email?: string;
  role: string; // ROLE_ADMIN, ROLE_MANAGER, ROLE_CASHIER
}

interface AuthContextType {
  token: string | null;
  user: UserProfile | null;
  isAuthenticated: boolean;
  login: (token: string, user: UserProfile) => void;
  logout: () => void;
  hasRole: (roles: string[]) => boolean;
}

const TOKEN_KEY = 'elite_token';
const USER_KEY = 'elite_user';

function decodeJwtExpMs(jwt: string): number | null {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isTokenValid(jwt: string | null): boolean {
  if (!jwt) return false;
  const expMs = decodeJwtExpMs(jwt);
  if (expMs === null) return false;
  return expMs > Date.now();
}

function readInitialAuth(): { token: string | null; user: UserProfile | null } {
  const savedToken = localStorage.getItem(TOKEN_KEY);
  const savedUser = localStorage.getItem(USER_KEY);
  if (!isTokenValid(savedToken) || !savedUser) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return { token: null, user: null };
  }
  try {
    const parsed = JSON.parse(savedUser);
    if (!parsed || typeof parsed.id !== 'number' || typeof parsed.username !== 'string' || typeof parsed.role !== 'string') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return { token: null, user: null };
    }
    return {
      token: savedToken,
      user: { id: parsed.id, username: parsed.username, role: parsed.role },
    };
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return { token: null, user: null };
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = readInitialAuth();
  const [token, setToken] = useState<string | null>(initial.token);
  const [user, setUser] = useState<UserProfile | null>(initial.user);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback((newToken: string, userProfile: UserProfile) => {
    if (!isTokenValid(newToken)) {
      logout();
      return;
    }
    // Store only minimal non-sensitive profile data required for UI RBAC
    const minimalUser: UserProfile = {
      id: userProfile.id,
      username: userProfile.username,
      role: userProfile.role,
    };
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(minimalUser));
    setToken(newToken);
    setUser(minimalUser);
  }, [logout]);

  // Auto-logout when token expires
  useEffect(() => {
    if (!token) return;
    const expMs = decodeJwtExpMs(token);
    if (expMs === null || expMs <= Date.now()) {
      logout();
      return;
    }
    const timeoutId = window.setTimeout(() => {
      logout();
    }, Math.min(expMs - Date.now(), 2147483647));

    return () => window.clearTimeout(timeoutId);
  }, [token, logout]);

  // Verify token against backend on session restore (handles revoked/disabled accounts)
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!cancelled && (res.status === 401 || res.status === 403)) {
          logout();
        }
      })
      .catch(() => {
        // Keep session during transient offline errors; expiration timer still enforces expiry
      });
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  // Synchronize logout across browser tabs
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY && !event.newValue) {
        setToken(null);
        setUser(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const hasRole = useCallback(
    (allowedRoles: string[]) => {
      if (!user || !isTokenValid(token)) return false;
      return allowedRoles.includes(user.role);
    },
    [user, token]
  );

  const isAuthenticated = !!token && !!user && isTokenValid(token);

  return (
    <AuthContext.Provider value={{ token, user, isAuthenticated, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
