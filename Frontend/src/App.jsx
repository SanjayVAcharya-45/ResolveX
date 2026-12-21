import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import ProtectedRoute from './components/ProtectedRoute';
import { getDashboardPathForRole, useAuth } from './context/useAuth';
import LoginPage from './pages/LoginPage';
import Notifications from './pages/Notifications';
import RegisterPage from './pages/RegisterPage';
import TechnicianAssignedIssues from './pages/TechnicianAssignedIssues';
import TechnicianDashboard from './pages/TechnicianDashboard';
import UserDashboard from './pages/UserDashboard';
import UserIssues from './pages/UserIssues';
import UserProfile from './pages/UserProfile';
import UserReportIssue from './pages/UserReportIssue';
import './App.css';
import AdminDashboard from './pages/AdminDashboard';

function PublicRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
        <p className="route-loading-text">Loading ResolveX...</p>
      </div>
    );
  }

  if (isAuthenticated) {
    const dashboardPath = getDashboardPathForRole(user?.role);
    if (dashboardPath) {
      return <Navigate to={dashboardPath} replace />;
    }
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <RegisterPage />
            </PublicRoute>
          }
        />

        <Route
          path="/dashboard/user"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/user/issues"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <UserIssues />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/user/report"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <UserReportIssue />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/technician"
          element={
            <ProtectedRoute allowedRoles={['TECHNICIAN']}>
              <TechnicianDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/technician/issues"
          element={
            <ProtectedRoute allowedRoles={['TECHNICIAN']}>
              <TechnicianAssignedIssues />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['USER', 'TECHNICIAN', 'ADMIN']}>
              <UserProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={['USER', 'TECHNICIAN', 'ADMIN']}>
              <Notifications />
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
