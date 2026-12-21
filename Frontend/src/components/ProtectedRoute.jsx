import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getDashboardPathForRole, useAuth } from '../context/useAuth';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
        <p className="route-loading-text">Loading your ResolveX workspace...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    const userDashboard = getDashboardPathForRole(user?.role);
    return <Navigate to={userDashboard || '/login'} replace />;
  }

  return children;
}

export default ProtectedRoute;
