import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export function getRedirectPathForRole(role) {
  if (role === 'architect' || role === 'admin') {
    return '/admin';
  }
  return '/wizard';
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
