import { useCallback, useEffect, useState } from 'react';
import apiClient, { getApiErrorMessage, TOKEN_STORAGE_KEY } from '../api/apiClient';
import { AuthContext } from './authUtils';

const TOKEN_KEY = TOKEN_STORAGE_KEY;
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

    apiClient
      .get('/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!cancelled && res.data?.user) {
          persistAuth(token, res.data.user);
        }
      })
      .catch((err) => {
        if (err?.response?.status === 401 && !cancelled) {
          logout();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, initialAuth, logout, persistAuth]);

  const login = useCallback(
    async ({ email, password }) => {
      setLoading(true);
      try {
        const res = await apiClient.post('/auth/login', { email, password });
        const data = res.data;
        persistAuth(data.token, data.user);
        return data;
      } catch (err) {
        throw new Error(getApiErrorMessage(err, 'Unable to sign in.'));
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
        const res = await apiClient.post('/auth/register', {
          full_name,
          email,
          password,
          role,
        });
        const data = res.data;
        if (data.token && data.user) {
          persistAuth(data.token, data.user);
        }
        return data;
      } catch (err) {
        throw new Error(getApiErrorMessage(err, 'Unable to register account.'));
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
