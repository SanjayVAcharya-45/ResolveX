import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  RefreshCw,
  UserCheck,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/useAuth';
import api from '../services/api';

const STATUS_LABELS = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
};

const PRIORITY_LABELS = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
};

function formatDate(isoString) {
  if (!isoString) {
    return '—';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getErrorMessage(error) {
  if (!error.response) {
    return 'Unable to reach the server. Please verify the backend is running and try again.';
  }
  return (
    error.response.data?.detail ||
    error.response.data?.error ||
    'Unable to load the technician dashboard right now. Please try again.'
  );
}

function TechnicianDashboard() {
  const { user } = useAuth();

  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        const response = await api.get('/issues/dashboard/technician/');
        if (isMounted) {
          setDashboardData(response.data);
          setErrorMessage('');
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [refreshCount]);

  const handleRetry = () => {
    setErrorMessage('');
    setIsLoading(true);
    setRefreshCount((prev) => prev + 1);
  };

  const summary = dashboardData?.summary;
  const recentIssues = Array.isArray(dashboardData?.recent_issues)
    ? dashboardData.recent_issues
    : [];

  const statCards = [
    {
      label: 'Total Issues',
      value: summary?.total ?? 0,
      icon: ClipboardList,
      tone: 'neutral',
    },
    {
      label: 'Assigned',
      value: summary?.assigned ?? 0,
      icon: UserCheck,
      tone: 'assigned',
    },
    {
      label: 'In Progress',
      value: summary?.in_progress ?? 0,
      icon: Wrench,
      tone: 'progress',
    },
    {
      label: 'Resolved',
      value: summary?.resolved ?? 0,
      icon: CheckCircle2,
      tone: 'resolved',
    },
  ];

  return (
    <DashboardLayout title="Technician Dashboard">
      <section className="dash-welcome-card">
        <div className="dash-welcome-text">
          <h2 className="dash-welcome-title">
            Welcome back, {user?.username || 'Technician'}
          </h2>
          <p className="dash-welcome-subtitle">
            Manage and track your assigned issues across every stage of resolution.
          </p>
        </div>
      </section>

      {isLoading ? (
        <div className="dash-state-card" role="status" aria-live="polite">
          <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
          <p className="dash-state-title">Loading technician dashboard...</p>
          <p className="dash-state-subtitle">
            Fetching your assigned issue summary and recent assignments.
          </p>
        </div>
      ) : errorMessage ? (
        <div className="dash-state-card dash-state-card--error" role="alert">
          <AlertCircle size={28} className="dash-error-icon" aria-hidden="true" />
          <p className="dash-state-title">Could not load technician dashboard</p>
          <p className="dash-state-subtitle">{errorMessage}</p>
          <button type="button" className="dash-retry-btn" onClick={handleRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <section
            aria-label="Assigned Issue Statistics"
            className="stats-grid stats-grid--4"
          >
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <article key={card.label} className="stat-card">
                  <div className="stat-card-top">
                    <span className="stat-label">{card.label}</span>
                    <span
                      className={`stat-icon stat-icon--${card.tone}`}
                      aria-hidden="true"
                    >
                      <Icon size={17} />
                    </span>
                  </div>
                  <div className="stat-value">{card.value}</div>
                </article>
              );
            })}
          </section>

          <section className="dash-panel" aria-label="Recent Assigned Issues">
            <div className="dash-panel-header">
              <div>
                <h3 className="dash-panel-title">Recent Assigned Issues</h3>
                <p className="dash-panel-subtitle">
                  Your most recently assigned issues (up to 5).
                </p>
              </div>
              <span className="dash-panel-count">
                {recentIssues.length} shown
              </span>
            </div>

            {recentIssues.length === 0 ? (
              <div className="dash-empty-state">
                <div className="dash-empty-icon" aria-hidden="true">
                  <Clock size={24} />
                </div>
                <h4 className="dash-empty-title">No assigned issues yet</h4>
                <p className="dash-empty-subtitle">
                  Issues assigned to your technician account by an administrator will
                  appear here.
                </p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="issues-table">
                  <thead>
                    <tr>
                      <th>Issue ID</th>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Location</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Created Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentIssues.map((issue) => {
                      const priorityKey = (issue.priority || '').toLowerCase();
                      const statusKey = (issue.status || '').toLowerCase();

                      return (
                        <tr key={issue.id}>
                          <td className="cell-id">#{issue.id}</td>
                          <td className="cell-title">{issue.title}</td>
                          <td>{issue.category || '—'}</td>
                          <td>{issue.location || '—'}</td>
                          <td>
                            <span className={`badge badge-priority--${priorityKey}`}>
                              {PRIORITY_LABELS[issue.priority] || issue.priority || '—'}
                            </span>
                          </td>
                          <td>
                            <span className={`badge badge-status--${statusKey}`}>
                              {STATUS_LABELS[issue.status] || issue.status || '—'}
                            </span>
                          </td>
                          <td className="cell-date">{formatDate(issue.created_at)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </DashboardLayout>
  );
}

export default TechnicianDashboard;
