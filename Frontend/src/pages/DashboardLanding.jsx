import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Clock,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const ROLE_DETAILS = {
  USER: {
    label: 'USER',
    title: 'User Workspace',
    icon: User,
  },
  TECHNICIAN: {
    label: 'TECHNICIAN',
    title: 'Technician Workspace',
    icon: Wrench,
  },
  ADMIN: {
    label: 'ADMIN',
    title: 'Administrator Workspace',
    icon: ShieldCheck,
  },
};

function DashboardLanding() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const roleInfo = ROLE_DETAILS[user?.role] || {
    label: user?.role || 'UNKNOWN',
    title: 'ResolveX Workspace',
    icon: User,
  };
  const RoleIcon = roleInfo.icon;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="dashboard-shell">
      <header className="dashboard-topbar">
        <div className="brand-header">
          <div className="brand-logo" aria-hidden="true">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="brand-name">ResolveX</div>
            <div className="brand-tagline">Smart Issue Reporting &amp; Resolution Platform</div>
          </div>
        </div>

        <button type="button" className="btn-logout" onClick={handleLogout}>
          <LogOut size={16} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-card">
          <div className="dashboard-role-badge">
            <RoleIcon size={15} aria-hidden="true" />
            <span>Role: {roleInfo.label}</span>
          </div>

          <h1 className="dashboard-heading">
            Welcome, {user?.username || 'User'}
          </h1>
          <p className="dashboard-subtext">
            You are signed in to the <strong>{roleInfo.title}</strong>.
          </p>

          <div className="dashboard-notice">
            <Clock size={18} className="dashboard-notice-icon" aria-hidden="true" />
            <div>
              <div className="dashboard-notice-title">Your dashboard is coming soon.</div>
              <p className="dashboard-notice-body">
                Authentication and role-based access are active. Full issue tracking and
                management panels will be added in the upcoming stages.
              </p>
            </div>
          </div>

          {(user?.email || user?.department) && (
            <div className="dashboard-meta">
              {user?.email && (
                <div className="dashboard-meta-item">
                  <Mail size={15} aria-hidden="true" />
                  <span>{user.email}</span>
                </div>
              )}
              {user?.department && (
                <div className="dashboard-meta-item">
                  <Building2 size={15} aria-hidden="true" />
                  <span>{user.department}</span>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default DashboardLanding;
