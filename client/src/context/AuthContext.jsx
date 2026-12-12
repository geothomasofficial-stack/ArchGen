import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './authUtils';

const TOKEN_KEY = 'archgen3d_token';
const USER_KEY = 'archgen3d_user';

function readStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    if (!token || !rawUser) return { token: null, user: null };
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children, initialAuth = null }) {
  const [token, setToken] = useState(() => initialAuth?.token ?? readStoredAuth().token);
  const [user, setUser] = useState(() => initialAuth?.user ?? readStoredAuth().user);
  const [loading, setLoading] = useState(false);

  const persistAuth = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      if (nextToken && nextUser) {
        localStorage.setItem(TOKEN_KEY, nextToken);
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const logout = useCallback(() => {
    persistAuth(null, null);
  }, [persistAuth]);

  useEffect(() => {
    if (!token || initialAuth) return undefined;
    let cancelled = false;

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 401 && !cancelled) {
            logout();
          }
          return;
        }
        const data = await res.json();
        if (!cancelled && data?.user) {
          persistAuth(token, data.user);
        }
      })
      .catch(() => {
        // Keep stored session if backend is temporarily unreachable
      });

    return () => {
      cancelled = true;
    };
  }, [token, initialAuth, logout, persistAuth]);

  const login = useCallback(
    async ({ email, password }) => {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to sign in.');
        }
        persistAuth(data.token, data.user);
        return data;
      } finally {
        setLoading(false);
      }
    },
    [persistAuth],
  );

  const register = useCallback(
    async ({ full_name, email, password, role }) => {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full_name, email, password, role }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to register account.');
        }
        if (data.token && data.user) {
          persistAuth(data.token, data.user);
        }
        return data;
      } finally {
        setLoading(false);
      }
    },
    [persistAuth],
  );

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
