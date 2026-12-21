
import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderOpen,
  Loader2,
  PlusCircle,
  RefreshCw,
  UserCheck,
  Wrench,
  X,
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

const ISSUE_CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Network / Wi-Fi',
  'Computer / Hardware',
  'Projector / Audio-Visual',
  'Furniture',
  'Air Conditioning',
  'Other',
];

const INITIAL_FORM = {
  title: '',
  description: '',
  category: '',
  location: '',
  priority: 'MEDIUM',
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
    'Unable to load your dashboard right now. Please try again.'
  );
}

function getSubmissionError(error) {
  if (!error.response) {
    return 'Unable to reach the server. Please check your connection and try again.';
  }

  const data = error.response.data;

  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([field, messages]) => {
        const message = Array.isArray(messages)
          ? messages.join(' ')
          : String(messages);

        return `${field}: ${message}`;
      })
      .join(' ');
  }

  return 'Unable to submit your issue. Please try again.';
}

function UserDashboard() {
  const { user } = useAuth();

  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const [showIssueForm, setShowIssueForm] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        const response = await api.get('/issues/dashboard/user/');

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

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleOpenForm = () => {
    setShowIssueForm(true);
    setSubmissionError('');
    setSuccessMessage('');
  };

  const handleCloseForm = () => {
    if (isSubmitting) return;

    setShowIssueForm(false);
    setFormData(INITIAL_FORM);
    setSubmissionError('');
  };

  const handleSubmitIssue = async (event) => {
    event.preventDefault();

    setIsSubmitting(true);
    setSubmissionError('');
    setSuccessMessage('');

    try {
      const response = await api.post('/issues/', formData);

      setSuccessMessage(
        response.data?.message || 'Your issue has been reported successfully.',
      );

      setFormData(INITIAL_FORM);
      setShowIssueForm(false);
      setRefreshCount((prev) => prev + 1);
    } catch (error) {
      setSubmissionError(getSubmissionError(error));
    } finally {
      setIsSubmitting(false);
    }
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
      label: 'Open Issues',
      value: summary?.open ?? 0,
      icon: FolderOpen,
      tone: 'open',
    },
    {
      label: 'Assigned Issues',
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
    <DashboardLayout title="User Dashboard">
      <section className="dash-welcome-card">
        <div className="dash-welcome-text">
          <h2 className="dash-welcome-title">
            Welcome back, {user?.username || 'User'}
          </h2>
          <p className="dash-welcome-subtitle">
            Monitor the issues you have reported and track their progress from intake
            to resolution.
          </p>
        </div>

        <button
          type="button"
          className="dash-action-btn"
          onClick={handleOpenForm}
        >
          <PlusCircle size={17} aria-hidden="true" />
          <span>Report New Issue</span>
        </button>
      </section>

      {successMessage && (
        <div className="dash-success-banner" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{successMessage}</span>
          <button
            type="button"
            className="dash-banner-dismiss"
            onClick={() => setSuccessMessage('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {showIssueForm && (
        <section className="dash-panel issue-form-panel">
          <div className="dash-panel-header">
            <div>
              <h3 className="dash-panel-title">Report a New Issue</h3>
              <p className="dash-panel-subtitle">
                Provide the details so the administration team can resolve it.
              </p>
            </div>

            <button
              type="button"
              className="issue-form-close"
              onClick={handleCloseForm}
              disabled={isSubmitting}
              aria-label="Close issue form"
            >
              <X size={20} />
            </button>
          </div>

          {submissionError && (
            <div className="dash-error-banner" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{submissionError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitIssue} className="issue-form">
            <div className="issue-form-grid">
              <div className="issue-form-field issue-form-field--full">
                <label htmlFor="issue-title">Issue Title *</label>
                <input
                  id="issue-title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleFormChange}
                  placeholder="e.g. Projector not working"
                  maxLength={200}
                  required
                />
              </div>

              <div className="issue-form-field">
                <label htmlFor="issue-category">Category *</label>
                <select
                  id="issue-category"
                  name="category"
                  value={formData.category}
                  onChange={handleFormChange}
                  required
                >
                  <option value="">Select a category</option>
                  {ISSUE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="issue-form-field">
                <label htmlFor="issue-location">Location *</label>
                <input
                  id="issue-location"
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleFormChange}
                  placeholder="e.g. Block A, Room 204"
                  maxLength={200}
                  required
                />
              </div>

              <div className="issue-form-field">
                <label htmlFor="issue-priority">Priority</label>
                <select
                  id="issue-priority"
                  name="priority"
                  value={formData.priority}
                  onChange={handleFormChange}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>

              <div className="issue-form-field issue-form-field--full">
                <label htmlFor="issue-description">Description *</label>
                <textarea
                  id="issue-description"
                  name="description"
                  value={formData.description}
                  onChange={handleFormChange}
                  placeholder="Explain the issue in detail..."
                  rows={5}
                  required
                />
              </div>
            </div>

            <div className="issue-form-actions">
              <button
                type="button"
                className="issue-cancel-btn"
                onClick={handleCloseForm}
                disabled={isSubmitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="dash-action-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={17} className="spin-icon" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle size={17} />
                    <span>Submit Issue</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {isLoading ? (
        <div className="dash-state-card" role="status" aria-live="polite">
          <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
          <p className="dash-state-title">Loading your dashboard...</p>
          <p className="dash-state-subtitle">
            Fetching your latest issue statistics and recent reports.
          </p>
        </div>
      ) : errorMessage ? (
        <div className="dash-state-card dash-state-card--error" role="alert">
          <AlertCircle size={28} className="dash-error-icon" aria-hidden="true" />
          <p className="dash-state-title">Could not load dashboard data</p>
          <p className="dash-state-subtitle">{errorMessage}</p>
          <button type="button" className="dash-retry-btn" onClick={handleRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <section aria-label="Issue Statistics" className="stats-grid">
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

          <section className="dash-panel" aria-label="Recent Issues">
            <div className="dash-panel-header">
              <div>
                <h3 className="dash-panel-title">Recent Issues</h3>
                <p className="dash-panel-subtitle">
                  Your most recently reported issues (up to 5).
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
                <h4 className="dash-empty-title">No issues reported yet</h4>
                <p className="dash-empty-subtitle">
                  When you submit an issue, it will appear here with its live priority,
                  assignment, and resolution status.
                </p>
                <button
                  type="button"
                  className="dash-action-btn"
                  onClick={handleOpenForm}
                >
                  <PlusCircle size={17} aria-hidden="true" />
                  <span>Report New Issue</span>
                </button>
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
                      <th>Reported Date</th>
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

export default UserDashboard;
