import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  User,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/useAuth';
import api from '../services/api';

const STATUS_OPTIONS = [
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
];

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

const ACTIVITY_ACTION_LABELS = {
  CREATED: 'Created',
  ASSIGNED: 'Assigned',
  STATUS_UPDATED: 'Status Updated',
  COMMENT_ADDED: 'Comment Added',
};

const EMPTY_FILTERS = {
  search: '',
  status: '',
  priority: '',
  category: '',
};

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

function formatDateTime(value) {
  if (!value) return '—';

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error.response) {
    return 'Unable to reach the server. Please verify the backend is running.';
  }

  const data = error.response.data;
  if (!data) {
    return fallback;
  }

  if (typeof data === 'string') {
    return data;
  }

  if (data.detail) {
    return String(data.detail);
  }

  if (data.error) {
    return String(data.error);
  }

  if (data.status) {
    return Array.isArray(data.status) ? data.status.join(' ') : String(data.status);
  }

  if (typeof data === 'object') {
    const messages = Object.values(data)
      .flat()
      .map((item) => String(item))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }

  return fallback;
}

function TechnicianAssignedIssues() {
  const { user } = useAuth();
  const activeIssueIdRef = useRef(null);

  const [issues, setIssues] = useState([]);
  const [knownCategories, setKnownCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const [refreshCount, setRefreshCount] = useState(0);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);

  const [detailModal, setDetailModal] = useState(null);
  const [activeTab, setActiveTab] = useState('comments');

  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [commentMessage, setCommentMessage] = useState('');
  const [commentValidationError, setCommentValidationError] = useState('');
  const [commentSubmitError, setCommentSubmitError] = useState('');
  const [commentSubmitSuccess, setCommentSubmitSuccess] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const [activities, setActivities] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState('');

  const [updatingIssueId, setUpdatingIssueId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadAssignedIssues() {
      try {
        const params = {
          page: currentPage,
          page_size: pageSize,
        };

        if (appliedFilters.search.trim()) {
          params.search = appliedFilters.search.trim();
        }
        if (appliedFilters.status) {
          params.status = appliedFilters.status;
        }
        if (appliedFilters.priority) {
          params.priority = appliedFilters.priority;
        }
        if (appliedFilters.category) {
          params.category = appliedFilters.category;
        }

        const response = await api.get('/issues/technician/assigned/', { params });

        if (!isMounted) {
          return;
        }

        const results = Array.isArray(response.data?.results)
          ? response.data.results
          : [];

        setIssues(results);
        setTotalCount(response.data?.count ?? 0);
        setErrorMessage('');

        setKnownCategories((previous) => {
          const merged = new Set(previous);
          results.forEach((issue) => {
            if (issue.category) {
              merged.add(issue.category);
            }
          });
          return Array.from(merged).sort((a, b) => a.localeCompare(b));
        });
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            getErrorMessage(
              error,
              'Unable to load assigned issues right now. Please try again.'
            )
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadAssignedIssues();

    return () => {
      isMounted = false;
    };
  }, [appliedFilters, currentPage, pageSize, refreshCount]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setActionSuccess('');
    setActionError('');
    setErrorMessage('');
    setIsLoading(true);
    setCurrentPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setActionSuccess('');
    setActionError('');
    setErrorMessage('');
    setIsLoading(true);
    setCurrentPage(1);
    setAppliedFilters(EMPTY_FILTERS);
  };

  const handleRefresh = () => {
    setErrorMessage('');
    setIsLoading(true);
    setRefreshCount((previous) => previous + 1);
  };

  const handlePageChange = (nextPage) => {
    setErrorMessage('');
    setIsLoading(true);
    setCurrentPage(nextPage);
  };

  const fetchComments = async (issueId) => {
    setCommentsLoading(true);
    setCommentsError('');

    try {
      const response = await api.get(`/issues/${issueId}/comments/`);
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      setComments(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      setCommentsError(
        getErrorMessage(error, 'Unable to load comments. Please try again.')
      );
    } finally {
      if (activeIssueIdRef.current === issueId) {
        setCommentsLoading(false);
      }
    }
  };

  const fetchActivities = async (issueId) => {
    setActivitiesLoading(true);
    setActivitiesError('');

    try {
      const response = await api.get(`/issues/${issueId}/activities/`);
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      setActivities(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      setActivitiesError(
        getErrorMessage(error, 'Unable to load activity history. Please try again.')
      );
    } finally {
      if (activeIssueIdRef.current === issueId) {
        setActivitiesLoading(false);
      }
    }
  };

  const closeDetailModal = () => {
    activeIssueIdRef.current = null;
    setDetailModal(null);
    setComments([]);
    setCommentsError('');
    setCommentMessage('');
    setCommentValidationError('');
    setCommentSubmitError('');
    setCommentSubmitSuccess('');
    setActivities([]);
    setActivitiesError('');
  };

  const handleViewDetails = async (issueId) => {
    activeIssueIdRef.current = issueId;
    setActionError('');
    setActiveTab('comments');
    setComments([]);
    setCommentsError('');
    setCommentMessage('');
    setCommentValidationError('');
    setCommentSubmitError('');
    setCommentSubmitSuccess('');
    setActivities([]);
    setActivitiesError('');
    setDetailModal({ loading: true, data: null });

    try {
      const response = await api.get(`/issues/${issueId}/`);
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      setDetailModal({ loading: false, data: response.data });
      fetchComments(issueId);
      fetchActivities(issueId);
    } catch (error) {
      if (activeIssueIdRef.current !== issueId) {
        return;
      }
      activeIssueIdRef.current = null;
      setDetailModal(null);
      setActionError(
        getErrorMessage(error, 'Unable to load issue details. Please try again.')
      );
    }
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    const issueId = detailModal?.data?.id;
    if (!issueId || isSubmittingComment) {
      return;
    }

    const trimmed = commentMessage.trim();
    if (!trimmed) {
      setCommentValidationError('Comment message cannot be empty.');
      setCommentSubmitError('');
      setCommentSubmitSuccess('');
      return;
    }

    setIsSubmittingComment(true);
    setCommentValidationError('');
    setCommentSubmitError('');
    setCommentSubmitSuccess('');

    try {
      const response = await api.post(`/issues/${issueId}/comments/`, {
        message: trimmed,
      });

      if (activeIssueIdRef.current !== issueId) {
        return;
      }

      setCommentMessage('');
      setCommentSubmitSuccess(
        response.data?.message || 'Comment added successfully.'
      );
      await Promise.all([fetchComments(issueId), fetchActivities(issueId)]);
    } catch (error) {
      if (activeIssueIdRef.current === issueId) {
        setCommentSubmitError(
          getErrorMessage(error, 'Unable to post comment. Please try again.')
        );
      }
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleStatusUpdate = async (issue, nextStatus) => {
    if (updatingIssueId !== null) {
      return;
    }

    setUpdatingIssueId(issue.id);
    setActionError('');
    setActionSuccess('');

    try {
      const response = await api.patch(`/issues/${issue.id}/status/`, {
        status: nextStatus,
      });

      const updatedIssue = response.data?.issue;
      if (updatedIssue) {
        setIssues((previous) =>
          previous.map((item) => (item.id === issue.id ? updatedIssue : item))
        );
        setDetailModal((previous) =>
          previous?.data?.id === issue.id
            ? { loading: false, data: updatedIssue }
            : previous
        );
      }

      if (activeIssueIdRef.current === issue.id) {
        fetchActivities(issue.id);
      }

      setActionSuccess(
        response.data?.message || 'Issue status updated successfully.'
      );
      setRefreshCount((previous) => previous + 1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Unable to update issue status. Please try again.')
      );
    } finally {
      setUpdatingIssueId(null);
    }
  };

  const actorNameById = activities.reduce((acc, item) => {
    if (item.actor != null && item.actor_name && !acc[item.actor]) {
      acc[item.actor] = item.actor_name;
    }
    return acc;
  }, {});

  const formatCommentAuthor = (authorId) => {
    if (authorId == null) {
      return 'Unknown user';
    }
    if (actorNameById[authorId]) {
      return authorId === detailModal?.data?.assigned_to
        ? `${actorNameById[authorId]} (You)`
        : actorNameById[authorId];
    }
    if (authorId === detailModal?.data?.assigned_to && user?.username) {
      return `${user.username} (You)`;
    }
    if (authorId === detailModal?.data?.reported_by) {
      return `User #${authorId} (Reporter)`;
    }
    return `User #${authorId}`;
  };

  const categoryOptions = Array.from(
    new Set([
      ...knownCategories,
      ...(filters.category ? [filters.category] : []),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const hasActiveFilters = Boolean(
    appliedFilters.search ||
      appliedFilters.status ||
      appliedFilters.priority ||
      appliedFilters.category
  );

  return (
    <DashboardLayout title="Assigned Issues">
      <section className="dash-panel" aria-label="Assigned Issues Management">
        <div className="dash-panel-header">
          <div>
            <h2 className="dash-panel-title">Assigned Issues</h2>
            <p className="dash-panel-subtitle">
              Search, filter, inspect, and update the status of issues assigned to you.
            </p>
          </div>

          <button
            type="button"
            className="dash-retry-btn tech-header-refresh"
            onClick={handleRefresh}
            disabled={isLoading}
          >
            <RefreshCw size={15} className={isLoading ? 'spin-icon' : ''} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="tech-panel-body">
          {actionSuccess && (
            <div className="dash-success-banner tech-banner" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{actionSuccess}</span>
              <button
                type="button"
                className="dash-banner-dismiss"
                onClick={() => setActionSuccess('')}
              >
                Dismiss
              </button>
            </div>
          )}

          {actionError && (
            <div className="dash-error-banner tech-banner" role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{actionError}</span>
              <button
                type="button"
                className="dash-banner-dismiss"
                onClick={() => setActionError('')}
              >
                Dismiss
              </button>
            </div>
          )}

          <form className="admin-filter-form" onSubmit={handleApplyFilters}>
            <div className="admin-filter-field admin-filter-search">
              <label htmlFor="tech-search">Search issues</label>
              <input
                id="tech-search"
                name="search"
                value={filters.search}
                onChange={handleFilterChange}
                placeholder="Search title or description"
              />
            </div>

            <div className="admin-filter-field">
              <label htmlFor="tech-status">Status</label>
              <select
                id="tech-status"
                name="status"
                value={filters.status}
                onChange={handleFilterChange}
              >
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-filter-field">
              <label htmlFor="tech-priority">Priority</label>
              <select
                id="tech-priority"
                name="priority"
                value={filters.priority}
                onChange={handleFilterChange}
              >
                <option value="">All priorities</option>
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-filter-field">
              <label htmlFor="tech-category">Category</label>
              <select
                id="tech-category"
                name="category"
                value={filters.category}
                onChange={handleFilterChange}
              >
                <option value="">All categories</option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-filter-actions">
              <button type="submit" className="dash-action-btn" disabled={isLoading}>
                Apply Filters
              </button>
              <button
                type="button"
                className="issue-cancel-btn"
                onClick={handleClearFilters}
                disabled={isLoading}
              >
                Clear
              </button>
            </div>
          </form>

          {errorMessage ? (
            <div className="dash-state-card dash-state-card--error" role="alert">
              <AlertCircle size={26} className="dash-error-icon" aria-hidden="true" />
              <p className="dash-state-title">Could not load assigned issues</p>
              <p className="dash-state-subtitle">{errorMessage}</p>
              <button
                type="button"
                className="dash-retry-btn"
                onClick={handleRefresh}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : isLoading ? (
            <div className="dash-state-card" role="status" aria-live="polite">
              <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
              <p className="dash-state-title">Loading assigned issues...</p>
              <p className="dash-state-subtitle">
                Fetching issues assigned to your account.
              </p>
            </div>
          ) : issues.length === 0 ? (
            <div className="dash-empty-state">
              <div className="dash-empty-icon" aria-hidden="true">
                <Clock size={24} />
              </div>
              <h3 className="dash-empty-title">
                {hasActiveFilters ? 'No matching assigned issues' : 'No assigned issues yet'}
              </h3>
              <p className="dash-empty-subtitle">
                {hasActiveFilters
                  ? 'Try adjusting your search text or filter selections.'
                  : 'Issues assigned to your technician account by an administrator will appear here.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="issue-cancel-btn"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="table-wrapper tech-table-wrapper">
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
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issues.map((issue) => {
                      const priorityKey = (issue.priority || '').toLowerCase();
                      const statusKey = (issue.status || '').toLowerCase();
                      const isUpdating = updatingIssueId === issue.id;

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
                          <td>
                            <div className="tech-issue-actions">
                              <button
                                type="button"
                                className="admin-icon-btn"
                                title="View Details"
                                aria-label={`View details for issue ${issue.id}`}
                                onClick={() => handleViewDetails(issue.id)}
                              >
                                <Eye size={16} aria-hidden="true" />
                              </button>

                              {issue.status === 'ASSIGNED' && (
                                <button
                                  type="button"
                                  className="tech-status-btn tech-status-btn--start"
                                  disabled={updatingIssueId !== null}
                                  onClick={() => handleStatusUpdate(issue, 'IN_PROGRESS')}
                                >
                                  {isUpdating ? (
                                    <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                                  ) : (
                                    <Play size={14} aria-hidden="true" />
                                  )}
                                  <span>{isUpdating ? 'Updating...' : 'Start Work'}</span>
                                </button>
                              )}

                              {issue.status === 'IN_PROGRESS' && (
                                <button
                                  type="button"
                                  className="tech-status-btn tech-status-btn--resolve"
                                  disabled={updatingIssueId !== null}
                                  onClick={() => handleStatusUpdate(issue, 'RESOLVED')}
                                >
                                  {isUpdating ? (
                                    <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                                  ) : (
                                    <CheckCircle2 size={14} aria-hidden="true" />
                                  )}
                                  <span>
                                    {isUpdating ? 'Updating...' : 'Mark as Resolved'}
                                  </span>
                                </button>
                              )}

                              {issue.status === 'RESOLVED' && (
                                <span className="admin-resolved-label">Resolved</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="admin-pagination">
                <span>
                  Showing {(currentPage - 1) * pageSize + 1}–
                  {Math.min(currentPage * pageSize, totalCount)} of {totalCount} issues
                </span>

                <div className="admin-pagination-actions">
                  <button
                    type="button"
                    className="issue-cancel-btn"
                    disabled={currentPage <= 1 || isLoading}
                    onClick={() => handlePageChange(currentPage - 1)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <span>
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    className="issue-cancel-btn"
                    disabled={currentPage >= totalPages || isLoading}
                    onClick={() => handlePageChange(currentPage + 1)}
                  >
                    <span>Next</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {detailModal && (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            if (!detailModal.loading && !isSubmittingComment) {
              closeDetailModal();
            }
          }}
        >
          <section
            className="admin-modal tech-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tech-detail-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3 id="tech-detail-modal-title">Issue Details</h3>

              <button
                type="button"
                className="issue-form-close"
                onClick={closeDetailModal}
                disabled={isSubmittingComment}
                aria-label="Close issue details"
              >
                <X size={20} />
              </button>
            </div>

            {detailModal.loading ? (
              <div className="dash-state-card" role="status">
                <Loader2 size={26} className="spin-icon route-loading-icon" aria-hidden="true" />
                <p className="dash-state-title">Loading issue details...</p>
              </div>
            ) : (
              detailModal.data && (
                <>
                  <div className="admin-issue-details">
                    <p>
                      <strong>Issue ID:</strong> #{detailModal.data.id}
                    </p>
                    <p>
                      <strong>Title:</strong> {detailModal.data.title}
                    </p>
                    <p>
                      <strong>Description:</strong>
                    </p>
                    <p>{detailModal.data.description}</p>
                    <p>
                      <strong>Category:</strong> {detailModal.data.category || '—'}
                    </p>
                    <p>
                      <strong>Location:</strong> {detailModal.data.location || '—'}
                    </p>
                    <p>
                      <strong>Priority:</strong>{' '}
                      <span
                        className={`badge badge-priority--${(
                          detailModal.data.priority || ''
                        ).toLowerCase()}`}
                      >
                        {PRIORITY_LABELS[detailModal.data.priority] ||
                          detailModal.data.priority}
                      </span>
                    </p>
                    <p>
                      <strong>Current Status:</strong>{' '}
                      <span
                        className={`badge badge-status--${(
                          detailModal.data.status || ''
                        ).toLowerCase()}`}
                      >
                        {STATUS_LABELS[detailModal.data.status] ||
                          detailModal.data.status}
                      </span>
                    </p>
                    <p>
                      <strong>Created Date:</strong>{' '}
                      {formatDateTime(detailModal.data.created_at)}
                    </p>
                    <p>
                      <strong>Updated Date:</strong>{' '}
                      {formatDateTime(detailModal.data.updated_at)}
                    </p>
                  </div>

                  <div className="issue-form-actions tech-detail-status-actions">
                    {detailModal.data.status === 'ASSIGNED' && (
                      <button
                        type="button"
                        className="dash-action-btn"
                        disabled={updatingIssueId !== null}
                        onClick={() =>
                          handleStatusUpdate(detailModal.data, 'IN_PROGRESS')
                        }
                      >
                        {updatingIssueId === detailModal.data.id
                          ? 'Updating...'
                          : 'Start Work'}
                      </button>
                    )}

                    {detailModal.data.status === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        className="dash-action-btn"
                        disabled={updatingIssueId !== null}
                        onClick={() =>
                          handleStatusUpdate(detailModal.data, 'RESOLVED')
                        }
                      >
                        {updatingIssueId === detailModal.data.id
                          ? 'Updating...'
                          : 'Mark as Resolved'}
                      </button>
                    )}

                    <button
                      type="button"
                      className="issue-cancel-btn"
                      onClick={closeDetailModal}
                      disabled={isSubmittingComment}
                    >
                      Close
                    </button>
                  </div>

                  <div className="tech-modal-tabs-section">
                    <div className="tech-modal-tabs-header">
                      <div className="tech-modal-tabs" role="tablist" aria-label="Issue Collaboration">
                        <button
                          type="button"
                          role="tab"
                          id="tab-comments"
                          aria-selected={activeTab === 'comments'}
                          aria-controls="panel-comments"
                          className={`tech-tab-btn${
                            activeTab === 'comments' ? ' tech-tab-btn--active' : ''
                          }`}
                          onClick={() => setActiveTab('comments')}
                        >
                          <MessageSquare size={15} aria-hidden="true" />
                          <span>Comments</span>
                          <span className="tech-tab-count">{comments.length}</span>
                        </button>

                        <button
                          type="button"
                          role="tab"
                          id="tab-activities"
                          aria-selected={activeTab === 'activities'}
                          aria-controls="panel-activities"
                          className={`tech-tab-btn${
                            activeTab === 'activities' ? ' tech-tab-btn--active' : ''
                          }`}
                          onClick={() => setActiveTab('activities')}
                        >
                          <Activity size={15} aria-hidden="true" />
                          <span>Activity History</span>
                          <span className="tech-tab-count">{activities.length}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className="tech-tab-refresh-btn"
                        onClick={() =>
                          activeTab === 'comments'
                            ? fetchComments(detailModal.data.id)
                            : fetchActivities(detailModal.data.id)
                        }
                        disabled={
                          activeTab === 'comments' ? commentsLoading : activitiesLoading
                        }
                        title={
                          activeTab === 'comments'
                            ? 'Refresh comments'
                            : 'Refresh activity history'
                        }
                      >
                        <RefreshCw
                          size={14}
                          className={
                            (activeTab === 'comments'
                              ? commentsLoading
                              : activitiesLoading)
                              ? 'spin-icon'
                              : ''
                          }
                          aria-hidden="true"
                        />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {activeTab === 'comments' ? (
                      <div
                        id="panel-comments"
                        role="tabpanel"
                        aria-labelledby="tab-comments"
                        className="tech-tab-panel"
                      >
                        {commentsLoading ? (
                          <div className="tech-tab-state" role="status">
                            <Loader2 size={20} className="spin-icon route-loading-icon" aria-hidden="true" />
                            <span>Loading comments...</span>
                          </div>
                        ) : commentsError ? (
                          <div className="dash-error-banner tech-tab-banner" role="alert">
                            <AlertCircle size={16} aria-hidden="true" />
                            <span>{commentsError}</span>
                            <button
                              type="button"
                              className="dash-banner-dismiss"
                              onClick={() => fetchComments(detailModal.data.id)}
                            >
                              Retry
                            </button>
                          </div>
                        ) : comments.length === 0 ? (
                          <div className="tech-tab-empty">
                            <MessageSquare size={20} aria-hidden="true" />
                            <p>No comments yet. Add the first update below.</p>
                          </div>
                        ) : (
                          <ul className="tech-comments-list">
                            {comments.map((comment) => (
                              <li key={comment.id} className="tech-comment-item">
                                <div className="tech-comment-meta">
                                  <span className="tech-comment-author">
                                    <User size={13} aria-hidden="true" />
                                    <span>{formatCommentAuthor(comment.author)}</span>
                                  </span>
                                  <span className="tech-comment-date">
                                    {formatDateTime(comment.created_at)}
                                  </span>
                                </div>
                                <p className="tech-comment-body">{comment.message}</p>
                              </li>
                            ))}
                          </ul>
                        )}

                        {commentSubmitSuccess && (
                          <div className="dash-success-banner tech-tab-banner" role="status">
                            <CheckCircle2 size={16} aria-hidden="true" />
                            <span>{commentSubmitSuccess}</span>
                            <button
                              type="button"
                              className="dash-banner-dismiss"
                              onClick={() => setCommentSubmitSuccess('')}
                            >
                              Dismiss
                            </button>
                          </div>
                        )}

                        {commentSubmitError && (
                          <div className="dash-error-banner tech-tab-banner" role="alert">
                            <AlertCircle size={16} aria-hidden="true" />
                            <span>{commentSubmitError}</span>
                            <button
                              type="button"
                              className="dash-banner-dismiss"
                              onClick={() => setCommentSubmitError('')}
                            >
                              Dismiss
                            </button>
                          </div>
                        )}

                        <form className="tech-comment-form" onSubmit={handleCommentSubmit}>
                          <label htmlFor="tech-comment-input">Add a Comment</label>
                          <textarea
                            id="tech-comment-input"
                            rows={3}
                            value={commentMessage}
                            onChange={(event) => {
                              setCommentMessage(event.target.value);
                              if (commentValidationError) {
                                setCommentValidationError('');
                              }
                              if (commentSubmitError) {
                                setCommentSubmitError('');
                              }
                            }}
                            placeholder="Write an update or technical note..."
                            disabled={isSubmittingComment}
                            aria-invalid={Boolean(commentValidationError)}
                          />
                          {commentValidationError && (
                            <span className="field-error" role="alert">
                              <AlertCircle size={14} aria-hidden="true" />
                              <span>{commentValidationError}</span>
                            </span>
                          )}
                          <div className="tech-comment-form-actions">
                            <button
                              type="submit"
                              className="dash-action-btn"
                              disabled={isSubmittingComment}
                            >
                              {isSubmittingComment ? (
                                <>
                                  <Loader2 size={15} className="spin-icon" aria-hidden="true" />
                                  <span>Submitting...</span>
                                </>
                              ) : (
                                <>
                                  <Send size={15} aria-hidden="true" />
                                  <span>Submit Comment</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      </div>
                    ) : (
                      <div
                        id="panel-activities"
                        role="tabpanel"
                        aria-labelledby="tab-activities"
                        className="tech-tab-panel"
                      >
                        {activitiesLoading ? (
                          <div className="tech-tab-state" role="status">
                            <Loader2 size={20} className="spin-icon route-loading-icon" aria-hidden="true" />
                            <span>Loading activity history...</span>
                          </div>
                        ) : activitiesError ? (
                          <div className="dash-error-banner tech-tab-banner" role="alert">
                            <AlertCircle size={16} aria-hidden="true" />
                            <span>{activitiesError}</span>
                            <button
                              type="button"
                              className="dash-banner-dismiss"
                              onClick={() => fetchActivities(detailModal.data.id)}
                            >
                              Retry
                            </button>
                          </div>
                        ) : activities.length === 0 ? (
                          <div className="tech-tab-empty">
                            <Activity size={20} aria-hidden="true" />
                            <p>No activity records found for this issue yet.</p>
                          </div>
                        ) : (
                          <ol className="tech-activity-timeline">
                            {activities.map((activity) => {
                              const actionKey = (activity.action || '').toLowerCase();
                              const actorLabel =
                                activity.actor_name ||
                                (activity.actor != null
                                  ? `User #${activity.actor}`
                                  : 'System');

                              return (
                                <li key={activity.id} className="tech-activity-item">
                                  <span className="tech-activity-dot" aria-hidden="true" />
                                  <div className="tech-activity-card">
                                    <div className="tech-activity-top">
                                      <span
                                        className={`tech-activity-action tech-activity-action--${actionKey}`}
                                      >
                                        {ACTIVITY_ACTION_LABELS[activity.action] ||
                                          activity.action}
                                      </span>
                                      <span className="tech-activity-date">
                                        {formatDateTime(activity.created_at)}
                                      </span>
                                    </div>
                                    <p className="tech-activity-desc">
                                      {activity.description}
                                    </p>
                                    <div className="tech-activity-actor">
                                      <User size={13} aria-hidden="true" />
                                      <span>{actorLabel}</span>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

export default TechnicianAssignedIssues;
