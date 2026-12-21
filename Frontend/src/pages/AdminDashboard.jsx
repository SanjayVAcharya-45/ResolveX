
import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  RefreshCw,
  Users,
  Wrench,
} from 'lucide-react';

import DashboardLayout from '../components/DashboardLayout';
import AdminIssueManagement from '../components/AdminIssueManagement';
import AdminTechnicianManagement from '../components/AdminTechnicianManagement';
import AdminUserManagement from '../components/AdminUserManagement';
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
  if (!isoString) return '—';

  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) return '—';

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
    'Unable to load the admin dashboard. Please try again.'
  );
}

function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        const response = await api.get('/issues/dashboard/admin/');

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

  const statusSummary = dashboardData?.status_summary || {};
  const prioritySummary = dashboardData?.priority_summary || {};

  const recentIssues = Array.isArray(dashboardData?.recent_issues)
    ? dashboardData.recent_issues
    : [];

  const statCards = [
    {
      label: 'Total Users',
      value: dashboardData?.total_users ?? 0,
      icon: Users,
      tone: 'neutral',
    },
    {
      label: 'Technicians',
      value: dashboardData?.total_technicians ?? 0,
      icon: Wrench,
      tone: 'assigned',
    },
    {
      label: 'Total Issues',
      value: dashboardData?.total_issues ?? 0,
      icon: ClipboardList,
      tone: 'progress',
    },
    {
      label: 'Resolved Issues',
      value: statusSummary.RESOLVED ?? 0,
      icon: CheckCircle2,
      tone: 'resolved',
    },
  ];

  const statusItems = [
    { key: 'OPEN', label: 'Open' },
    { key: 'ASSIGNED', label: 'Assigned' },
    { key: 'IN_PROGRESS', label: 'In Progress' },
    { key: 'RESOLVED', label: 'Resolved' },
  ];

  const priorityItems = [
    { key: 'LOW', label: 'Low' },
    { key: 'MEDIUM', label: 'Medium' },
    { key: 'HIGH', label: 'High' },
    { key: 'CRITICAL', label: 'Critical' },
  ];

  const totalIssues = dashboardData?.total_issues ?? 0;

  return (
    <DashboardLayout title="Admin Dashboard">
      <section className="dash-welcome-card">
        <div className="dash-welcome-text">
          <h2 className="dash-welcome-title">
            Administrator Overview
          </h2>
          <p className="dash-welcome-subtitle">
            Monitor platform users, technicians, and reported issues.
          </p>
        </div>
      </section>

      {isLoading ? (
        <div className="dash-state-card" role="status">
          <Loader2
            size={28}
            className="spin-icon route-loading-icon"
            aria-hidden="true"
          />
          <p className="dash-state-title">
            Loading admin dashboard...
          </p>
          <p className="dash-state-subtitle">
            Fetching platform statistics and recent issues.
          </p>
        </div>
      ) : errorMessage ? (
        <div className="dash-state-card dash-state-card--error" role="alert">
          <AlertCircle size={28} className="dash-error-icon" />
          <p className="dash-state-title">
            Could not load admin dashboard
          </p>
          <p className="dash-state-subtitle">{errorMessage}</p>

          <button
            type="button"
            className="dash-retry-btn"
            onClick={handleRetry}
          >
            <RefreshCw size={16} />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          {/* Platform Statistics */}
          <section
            aria-label="Platform Statistics"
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

          {/* Issue Status and Priority Overview */}
          <div className="admin-summary-grid">
            <section className="dash-panel">
              <div className="dash-panel-header">
                <div>
                  <h3 className="dash-panel-title">
                    Issue Status Overview
                  </h3>
                  <p className="dash-panel-subtitle">
                    Distribution of reported issues by status.
                  </p>
                </div>
              </div>

              <div className="admin-breakdown-list">
                {statusItems.map((item) => {
                  const count = statusSummary[item.key] ?? 0;
                  const percentage =
                    totalIssues > 0 ? (count / totalIssues) * 100 : 0;

                  return (
                    <div className="admin-breakdown-item" key={item.key}>
                      <div className="admin-breakdown-label">
                        <span>{item.label}</span>
                        <strong>{count}</strong>
                      </div>

                      <div className="admin-progress-track">
                        <div
                          className="admin-progress-fill"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="dash-panel">
              <div className="dash-panel-header">
                <div>
                  <h3 className="dash-panel-title">
                    Priority Overview
                  </h3>
                  <p className="dash-panel-subtitle">
                    Distribution of issues by priority.
                  </p>
                </div>
              </div>

              <div className="admin-breakdown-list">
                {priorityItems.map((item) => {
                  const count = prioritySummary[item.key] ?? 0;
                  const percentage =
                    totalIssues > 0 ? (count / totalIssues) * 100 : 0;

                  return (
                    <div className="admin-breakdown-item" key={item.key}>
                      <div className="admin-breakdown-label">
                        <span>{item.label}</span>
                        <strong>{count}</strong>
                      </div>

                      <div className="admin-progress-track">
                        <div
                          className={`admin-progress-fill admin-progress-fill--${item.key.toLowerCase()}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Recent Issues */}
          <section className="dash-panel" aria-label="Recent Issues">
            <div className="dash-panel-header">
              <div>
                <h3 className="dash-panel-title">
                  Recent Issues
                </h3>
                <p className="dash-panel-subtitle">
                  The five most recently reported issues.
                </p>
              </div>

              <span className="dash-panel-count">
                {recentIssues.length} shown
              </span>
            </div>

            {recentIssues.length === 0 ? (
              <div className="dash-empty-state">
                <div className="dash-empty-icon">
                  <Clock size={24} />
                </div>

                <h4 className="dash-empty-title">
                  No issues reported yet
                </h4>

                <p className="dash-empty-subtitle">
                  Newly reported issues will appear here.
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
                            <span
                              className={`badge badge-priority--${priorityKey}`}
                            >
                              {PRIORITY_LABELS[issue.priority] ||
                                issue.priority ||
                                '—'}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`badge badge-status--${statusKey}`}
                            >
                              {STATUS_LABELS[issue.status] ||
                                issue.status ||
                                '—'}
                            </span>
                          </td>

                          <td className="cell-date">
                            {formatDate(issue.created_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Full Issue Management */}
          <AdminIssueManagement />
          <AdminTechnicianManagement />
          <AdminUserManagement />
        </>
      )}
    </DashboardLayout>
  );
}

export default AdminDashboard;
