import { Navigate } from 'react-router-dom';
import { getRedirectPathForRole, useAuth } from '../context/authUtils';

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-dark-on-surface-variant flex items-center justify-center font-mono text-[13px]">
        Verifying session...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRedirectPathForRole(user.role)} replace />;
  }

  return children;
}
