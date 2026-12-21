
import { useEffect, useRef, useState } from 'react';
import {
    Activity,
    AlertCircle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileText,
    Loader2,
    MessageSquare,
    RefreshCw,
    Send,
    User,
    UserPlus,
    X,
} from 'lucide-react';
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

const ACTIVITY_ACTION_LABELS = {
    CREATED: 'Created',
    ASSIGNED: 'Assigned',
    STATUS_UPDATED: 'Status Updated',
    COMMENT_ADDED: 'Comment Added',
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
        return 'Unable to reach the server. Check whether the backend is running.';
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

    if (data.message) {
        return Array.isArray(data.message) ? data.message.join(' ') : String(data.message);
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

function AdminIssueManagement() {
    const { user } = useAuth();
    const activeDetailIssueIdRef = useRef(null);

    const [issues, setIssues] = useState([]);
    const [technicians, setTechnicians] = useState([]);

    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [technicianError, setTechnicianError] = useState('');

    const [totalCount, setTotalCount] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize] = useState(5);
    const [refreshCount, setRefreshCount] = useState(0);

    const [filters, setFilters] = useState({
        search: '',
        status: '',
        priority: '',
        category: '',
    });

    const [appliedFilters, setAppliedFilters] = useState({
        search: '',
        status: '',
        priority: '',
        category: '',
    });

    const [selectedIssue, setSelectedIssue] = useState(null);
    const [activeDetailTab, setActiveDetailTab] = useState('details');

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

    const [selectedTechnician, setSelectedTechnician] = useState('');
    const [showAssignConfirmation, setShowAssignConfirmation] = useState(false);
    const [isAssigning, setIsAssigning] = useState(false);
    const [actionError, setActionError] = useState('');
    const [actionSuccess, setActionSuccess] = useState('');

    useEffect(() => {
        let isMounted = true;

        async function loadTechnicians() {
            try {
                const response = await api.get('/users/technicians/');

                if (isMounted) {
                    setTechnicians(Array.isArray(response.data) ? response.data : []);
                    setTechnicianError('');
                }
            } catch (error) {
                if (isMounted) {
                    setTechnicianError(getErrorMessage(error));
                }
            }
        }

        loadTechnicians();

        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadIssues() {
            setIsLoading(true);
            setErrorMessage('');

            try {
                const response = await api.get('/issues/admin/all/', {
                    params: {
                        ...appliedFilters,
                        page: currentPage,
                        page_size: pageSize,
                    },
                });

                if (isMounted) {
                    setIssues(response.data.results || []);
                    setTotalCount(response.data.count ?? 0);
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

        loadIssues();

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
        setCurrentPage(1);
        setAppliedFilters({ ...filters });
        setActionSuccess('');
    };

    const handleClearFilters = () => {
        const emptyFilters = {
            search: '',
            status: '',
            priority: '',
            category: '',
        };

        setFilters(emptyFilters);
        setAppliedFilters(emptyFilters);
        setCurrentPage(1);
    };

    const fetchComments = async (issueId) => {
        setCommentsLoading(true);
        setCommentsError('');

        try {
            const response = await api.get(`/issues/${issueId}/comments/`);
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            setComments(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            setCommentsError(
                getErrorMessage(error, 'Unable to load comments. Please try again.'),
            );
        } finally {
            if (activeDetailIssueIdRef.current === issueId) {
                setCommentsLoading(false);
            }
        }
    };

    const fetchActivities = async (issueId) => {
        setActivitiesLoading(true);
        setActivitiesError('');

        try {
            const response = await api.get(`/issues/${issueId}/activities/`);
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            setActivities(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            setActivitiesError(
                getErrorMessage(error, 'Unable to load activity history. Please try again.'),
            );
        } finally {
            if (activeDetailIssueIdRef.current === issueId) {
                setActivitiesLoading(false);
            }
        }
    };

    const resetDetailResources = () => {
        activeDetailIssueIdRef.current = null;
        setComments([]);
        setCommentsLoading(false);
        setCommentsError('');
        setCommentMessage('');
        setCommentValidationError('');
        setCommentSubmitError('');
        setCommentSubmitSuccess('');
        setActivities([]);
        setActivitiesLoading(false);
        setActivitiesError('');
    };

    const closeModal = () => {
        if (isAssigning || isSubmittingComment) {
            return;
        }
        resetDetailResources();
        setSelectedIssue(null);
        setShowAssignConfirmation(false);
        setActionError('');
    };

    const handleViewIssue = async (issueId) => {
        resetDetailResources();
        activeDetailIssueIdRef.current = issueId;
        setActiveDetailTab('details');
        setSelectedIssue({ type: 'details', loading: true });
        setActionError('');

        try {
            const response = await api.get(`/issues/${issueId}/`);
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            setSelectedIssue({
                type: 'details',
                data: response.data,
            });
            fetchComments(issueId);
            fetchActivities(issueId);
        } catch (error) {
            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }
            resetDetailResources();
            setSelectedIssue(null);
            setActionError(getErrorMessage(error));
        }
    };

    const handleCommentSubmit = async (event) => {
        event.preventDefault();
        const issueId = selectedIssue?.type === 'details' ? selectedIssue.data?.id : null;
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

            if (activeDetailIssueIdRef.current !== issueId) {
                return;
            }

            setCommentMessage('');
            setCommentSubmitSuccess(
                response.data?.message || 'Comment added successfully.',
            );
            await Promise.all([fetchComments(issueId), fetchActivities(issueId)]);
        } catch (error) {
            if (activeDetailIssueIdRef.current === issueId) {
                setCommentSubmitError(
                    getErrorMessage(error, 'Unable to post comment. Please try again.'),
                );
            }
        } finally {
            setIsSubmittingComment(false);
        }
    };

    const handleOpenAssign = (issue) => {
        resetDetailResources();
        setSelectedIssue({
            type: 'assign',
            data: issue,
        });

        setSelectedTechnician(
            issue.assigned_to ? String(issue.assigned_to) : '',
        );

        setShowAssignConfirmation(false);
        setActionError('');
        setActionSuccess('');
    };


    const handleAssignIssue = (event) => {
        event.preventDefault();

        if (!selectedTechnician) {
            setActionError('Please select a technician.');
            return;
        }

        setActionError('');
        setShowAssignConfirmation(true);
    };

    const handleConfirmAssignment = async () => {
        if (!selectedIssue?.data || !selectedTechnician) {
            return;
        }

        setIsAssigning(true);
        setActionError('');
        setActionSuccess('');

        try {
            await api.patch(
                `/issues/${selectedIssue.data.id}/assign/`,
                {
                    assigned_to: Number(selectedTechnician),
                },
            );

            setSelectedIssue(null);
            setShowAssignConfirmation(false);
            setActionSuccess('Issue assigned successfully.');
            setRefreshCount((previous) => previous + 1);
        } catch (error) {
            setActionError(getErrorMessage(error));
        } finally {
            setIsAssigning(false);
        }
    };


    const actorNameById = activities.reduce((acc, item) => {
        if (item.actor != null && item.actor_name && !acc[item.actor]) {
            acc[item.actor] = item.actor_name;
        }
        return acc;
    }, {});

    const technicianNameById = technicians.reduce((acc, tech) => {
        if (tech.id != null && tech.username) {
            acc[tech.id] = tech.username;
        }
        return acc;
    }, {});

    const formatCommentAuthor = (authorId) => {
        if (authorId == null) {
            return 'Unknown user';
        }
        const resolvedName =
            actorNameById[authorId] || technicianNameById[authorId];
        if (resolvedName) {
            if (user?.username && resolvedName === user.username) {
                return `${resolvedName} (You)`;
            }
            return resolvedName;
        }
        if (authorId === selectedIssue?.data?.reported_by) {
            return `User #${authorId} (Reporter)`;
        }
        return `User #${authorId}`;
    };

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return (
        <section className="dash-panel admin-issue-management" id="issue-management">
            <div className="dash-panel-header">
                <div>
                    <h3 className="dash-panel-title">Issue Management</h3>
                    <p className="dash-panel-subtitle">
                        View, search, filter and assign reported issues.
                    </p>
                </div>

                <button
                    type="button"
                    className="dash-retry-btn"
                    onClick={() => setRefreshCount((previous) => previous + 1)}
                    disabled={isLoading}
                >
                    <RefreshCw size={15} />
                    Refresh
                </button>
            </div>

            {actionSuccess && (
                <div className="dash-success-banner" role="status">
                    {actionSuccess}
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
                <div className="dash-error-banner" role="alert">
                    <AlertCircle size={17} />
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
                    <label htmlFor="admin-search">Search issues</label>
                    <input
                        id="admin-search"
                        name="search"
                        value={filters.search}
                        onChange={handleFilterChange}
                        placeholder="Search title or description"
                    />
                </div>

                <div className="admin-filter-field">
                    <label htmlFor="admin-status">Status</label>
                    <select
                        id="admin-status"
                        name="status"
                        value={filters.status}
                        onChange={handleFilterChange}
                    >
                        <option value="">All statuses</option>
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="admin-filter-field">
                    <label htmlFor="admin-priority">Priority</label>
                    <select
                        id="admin-priority"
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
                    <label htmlFor="admin-category">Category</label>
                    <input
                        id="admin-category"
                        name="category"
                        value={filters.category}
                        onChange={handleFilterChange}
                        placeholder="Enter category"
                    />
                </div>

                <div className="admin-filter-actions">
                    <button type="submit" className="dash-action-btn">
                        Apply Filters
                    </button>
                    <button
                        type="button"
                        className="issue-cancel-btn"
                        onClick={handleClearFilters}
                    >
                        Clear
                    </button>
                </div>
            </form>

            {technicianError && (
                <div className="dash-error-banner" role="alert">
                    <AlertCircle size={17} />
                    <span>{technicianError}</span>
                </div>
            )}

            {errorMessage ? (
                <div className="dash-state-card dash-state-card--error" role="alert">
                    <AlertCircle size={26} />
                    <p className="dash-state-title">Could not load issues</p>
                    <p className="dash-state-subtitle">{errorMessage}</p>
                    <button
                        type="button"
                        className="dash-retry-btn"
                        onClick={() => setRefreshCount((previous) => previous + 1)}
                    >
                        <RefreshCw size={15} />
                        Retry
                    </button>
                </div>
            ) : isLoading ? (
                <div className="dash-state-card" role="status">
                    <Loader2 size={28} className="spin-icon route-loading-icon" />
                    <p className="dash-state-title">Loading reported issues...</p>
                </div>
            ) : issues.length === 0 ? (
                <div className="dash-empty-state">
                    <h4 className="dash-empty-title">No matching issues found</h4>
                    <p className="dash-empty-subtitle">
                        Try changing your search or filter criteria.
                    </p>
                </div>
            ) : (
                <>
                    <div className="table-wrapper">
                        <table className="issues-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Title</th>
                                    <th>Category</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Reported By</th>
                                    <th>Assigned To</th>
                                    <th>Created</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {issues.map((issue) => (
                                    <tr key={issue.id}>
                                        <td className="cell-id">#{issue.id}</td>
                                        <td className="cell-title">{issue.title}</td>
                                        <td>{issue.category || '—'}</td>
                                        <td>
                                            <span className={`badge badge-priority--${(issue.priority || '').toLowerCase()}`}>
                                                {PRIORITY_LABELS[issue.priority] || issue.priority}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`badge badge-status--${(issue.status || '').toLowerCase()}`}>
                                                {STATUS_LABELS[issue.status] || issue.status}
                                            </span>
                                        </td>
                                        <td>{issue.reported_by ?? '—'}</td>
                                        <td>{issue.assigned_to ?? 'Unassigned'}</td>
                                        <td className="cell-date">{formatDate(issue.created_at)}</td>
                                        <td>

                                            <div className="admin-issue-actions">
                                                {/* View Issue Details */}
                                                <button
                                                    type="button"
                                                    className="admin-icon-btn"
                                                    title="View issue details"
                                                    aria-label={`View issue ${issue.id}`}
                                                    onClick={() => handleViewIssue(issue.id)}
                                                >
                                                    <Eye size={16} />
                                                </button>

                                                {/* Assign Technician - hide for resolved issues */}
                                                {issue.status !== 'RESOLVED' ? (
                                                    <button
                                                        type="button"
                                                        className="admin-icon-btn"
                                                        title="Assign technician"
                                                        aria-label={`Assign issue ${issue.id}`}
                                                        onClick={() => handleOpenAssign(issue)}
                                                    >
                                                        <UserPlus size={16} />
                                                    </button>
                                                ) : (
                                                    <span className="admin-resolved-label">
                                                        Resolved
                                                    </span>
                                                )}
                                            </div>

                                        </td>
                                    </tr>
                                ))}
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
                                disabled={currentPage <= 1}
                                onClick={() => setCurrentPage((page) => page - 1)}
                            >
                                <ChevronLeft size={16} />
                                Previous
                            </button>

                            <span>Page {currentPage} of {totalPages}</span>

                            <button
                                type="button"
                                className="issue-cancel-btn"
                                disabled={currentPage >= totalPages}
                                onClick={() => setCurrentPage((page) => page + 1)}
                            >
                                Next
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                </>
            )}

            {selectedIssue && (
                <div
                    className="admin-modal-backdrop"
                    onClick={closeModal}
                >
                    <section
                        className={`admin-modal${
                            selectedIssue.type === 'details'
                                ? ' tech-detail-modal admin-detail-modal'
                                : ''
                        }`}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="admin-modal-header">
                            <h3 id="admin-modal-title">
                                {selectedIssue.type === 'details'
                                    ? 'Issue Details'
                                    : showAssignConfirmation
                                        ? 'Confirm Assignment'
                                        : 'Assign Technician'}
                            </h3>

                            <button
                                type="button"
                                className="issue-form-close"
                                onClick={closeModal}
                                disabled={isAssigning || isSubmittingComment}
                                aria-label="Close dialog"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {selectedIssue.type === 'details' ? (
                            selectedIssue.loading ? (
                                <div className="dash-state-card">
                                    <Loader2 size={26} className="spin-icon route-loading-icon" />
                                    <p>Loading issue details...</p>
                                </div>
                            ) : (
                                selectedIssue.data && (
                                    <div className="admin-detail-tabs-wrapper">
                                        <div className="tech-modal-tabs-header">
                                            <div
                                                className="tech-modal-tabs admin-detail-tabs"
                                                role="tablist"
                                                aria-label="Issue Details Sections"
                                            >
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    id="admin-tab-details"
                                                    aria-selected={activeDetailTab === 'details'}
                                                    aria-controls="admin-panel-details"
                                                    className={`tech-tab-btn${
                                                        activeDetailTab === 'details'
                                                            ? ' tech-tab-btn--active'
                                                            : ''
                                                    }`}
                                                    onClick={() => setActiveDetailTab('details')}
                                                >
                                                    <FileText size={15} aria-hidden="true" />
                                                    <span>Issue Details</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    role="tab"
                                                    id="admin-tab-comments"
                                                    aria-selected={activeDetailTab === 'comments'}
                                                    aria-controls="admin-panel-comments"
                                                    className={`tech-tab-btn${
                                                        activeDetailTab === 'comments'
                                                            ? ' tech-tab-btn--active'
                                                            : ''
                                                    }`}
                                                    onClick={() => setActiveDetailTab('comments')}
                                                >
                                                    <MessageSquare size={15} aria-hidden="true" />
                                                    <span>Comments</span>
                                                    <span className="tech-tab-count">
                                                        {comments.length}
                                                    </span>
                                                </button>

                                                <button
                                                    type="button"
                                                    role="tab"
                                                    id="admin-tab-activities"
                                                    aria-selected={activeDetailTab === 'activities'}
                                                    aria-controls="admin-panel-activities"
                                                    className={`tech-tab-btn${
                                                        activeDetailTab === 'activities'
                                                            ? ' tech-tab-btn--active'
                                                            : ''
                                                    }`}
                                                    onClick={() => setActiveDetailTab('activities')}
                                                >
                                                    <Activity size={15} aria-hidden="true" />
                                                    <span>Activity History</span>
                                                    <span className="tech-tab-count">
                                                        {activities.length}
                                                    </span>
                                                </button>
                                            </div>

                                            {activeDetailTab !== 'details' && (
                                                <button
                                                    type="button"
                                                    className="tech-tab-refresh-btn"
                                                    onClick={() =>
                                                        activeDetailTab === 'comments'
                                                            ? fetchComments(selectedIssue.data.id)
                                                            : fetchActivities(selectedIssue.data.id)
                                                    }
                                                    disabled={
                                                        activeDetailTab === 'comments'
                                                            ? commentsLoading
                                                            : activitiesLoading
                                                    }
                                                    title={
                                                        activeDetailTab === 'comments'
                                                            ? 'Refresh comments'
                                                            : 'Refresh activity history'
                                                    }
                                                >
                                                    <RefreshCw
                                                        size={14}
                                                        className={
                                                            (activeDetailTab === 'comments'
                                                                ? commentsLoading
                                                                : activitiesLoading)
                                                                ? 'spin-icon'
                                                                : ''
                                                        }
                                                        aria-hidden="true"
                                                    />
                                                    <span>Refresh</span>
                                                </button>
                                            )}
                                        </div>

                                        {activeDetailTab === 'details' && (
                                            <div
                                                id="admin-panel-details"
                                                role="tabpanel"
                                                aria-labelledby="admin-tab-details"
                                                className="tech-tab-panel"
                                            >
                                                <div className="admin-issue-details">
                                                    <p><strong>Issue ID:</strong> #{selectedIssue.data.id}</p>
                                                    <p><strong>Title:</strong> {selectedIssue.data.title}</p>
                                                    <p><strong>Description:</strong></p>
                                                    <p>{selectedIssue.data.description}</p>
                                                    <p><strong>Category:</strong> {selectedIssue.data.category || '—'}</p>
                                                    <p><strong>Location:</strong> {selectedIssue.data.location || '—'}</p>
                                                    <p>
                                                        <strong>Priority:</strong>{' '}
                                                        <span
                                                            className={`badge badge-priority--${(
                                                                selectedIssue.data.priority || ''
                                                            ).toLowerCase()}`}
                                                        >
                                                            {PRIORITY_LABELS[selectedIssue.data.priority] ||
                                                                selectedIssue.data.priority}
                                                        </span>
                                                    </p>
                                                    <p>
                                                        <strong>Status:</strong>{' '}
                                                        <span
                                                            className={`badge badge-status--${(
                                                                selectedIssue.data.status || ''
                                                            ).toLowerCase()}`}
                                                        >
                                                            {STATUS_LABELS[selectedIssue.data.status] ||
                                                                selectedIssue.data.status}
                                                        </span>
                                                    </p>
                                                    <p><strong>Reported By (User ID):</strong> {selectedIssue.data.reported_by}</p>
                                                    <p>
                                                        <strong>Assigned Technician:</strong>{' '}
                                                        {selectedIssue.data.assigned_to != null
                                                            ? technicianNameById[selectedIssue.data.assigned_to]
                                                                ? `${technicianNameById[selectedIssue.data.assigned_to]} (User #${selectedIssue.data.assigned_to})`
                                                                : `User #${selectedIssue.data.assigned_to}`
                                                            : 'Not assigned'}
                                                    </p>
                                                    <p><strong>Created:</strong> {formatDateTime(selectedIssue.data.created_at)}</p>
                                                    <p><strong>Updated:</strong> {formatDateTime(selectedIssue.data.updated_at)}</p>
                                                </div>

                                                <div className="issue-form-actions">
                                                    {selectedIssue.data.status !== 'RESOLVED' ? (
                                                        <button
                                                            type="button"
                                                            className="dash-action-btn"
                                                            onClick={() => handleOpenAssign(selectedIssue.data)}
                                                        >
                                                            <UserPlus size={16} aria-hidden="true" />
                                                            <span>
                                                                {selectedIssue.data.assigned_to
                                                                    ? 'Reassign Technician'
                                                                    : 'Assign Technician'}
                                                            </span>
                                                        </button>
                                                    ) : (
                                                        <span className="admin-resolved-label">
                                                            Resolved — Assignment Locked
                                                        </span>
                                                    )}

                                                    <button
                                                        type="button"
                                                        className="issue-cancel-btn"
                                                        onClick={closeModal}
                                                    >
                                                        Close
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {activeDetailTab === 'comments' && (
                                            <div
                                                id="admin-panel-comments"
                                                role="tabpanel"
                                                aria-labelledby="admin-tab-comments"
                                                className="tech-tab-panel"
                                            >
                                                {commentsLoading ? (
                                                    <div className="tech-tab-state" role="status">
                                                        <Loader2
                                                            size={20}
                                                            className="spin-icon route-loading-icon"
                                                            aria-hidden="true"
                                                        />
                                                        <span>Loading comments...</span>
                                                    </div>
                                                ) : commentsError ? (
                                                    <div className="dash-error-banner tech-tab-banner" role="alert">
                                                        <AlertCircle size={16} aria-hidden="true" />
                                                        <span>{commentsError}</span>
                                                        <button
                                                            type="button"
                                                            className="dash-banner-dismiss"
                                                            onClick={() => fetchComments(selectedIssue.data.id)}
                                                        >
                                                            Retry
                                                        </button>
                                                    </div>
                                                ) : comments.length === 0 ? (
                                                    <div className="tech-tab-empty">
                                                        <MessageSquare size={20} aria-hidden="true" />
                                                        <p>No comments yet. Add an administrative update below.</p>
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
                                                    <label htmlFor="admin-comment-input">Add a Comment</label>
                                                    <textarea
                                                        id="admin-comment-input"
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
                                                        placeholder="Write a comment or administrative note..."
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
                                                                    <Loader2
                                                                        size={15}
                                                                        className="spin-icon"
                                                                        aria-hidden="true"
                                                                    />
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
                                        )}

                                        {activeDetailTab === 'activities' && (
                                            <div
                                                id="admin-panel-activities"
                                                role="tabpanel"
                                                aria-labelledby="admin-tab-activities"
                                                className="tech-tab-panel"
                                            >
                                                {activitiesLoading ? (
                                                    <div className="tech-tab-state" role="status">
                                                        <Loader2
                                                            size={20}
                                                            className="spin-icon route-loading-icon"
                                                            aria-hidden="true"
                                                        />
                                                        <span>Loading activity history...</span>
                                                    </div>
                                                ) : activitiesError ? (
                                                    <div className="dash-error-banner tech-tab-banner" role="alert">
                                                        <AlertCircle size={16} aria-hidden="true" />
                                                        <span>{activitiesError}</span>
                                                        <button
                                                            type="button"
                                                            className="dash-banner-dismiss"
                                                            onClick={() => fetchActivities(selectedIssue.data.id)}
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
                                )
                            )
                        ) : showAssignConfirmation ? (
                            <div className="admin-assign-confirmation">
                                <div className="admin-confirmation-icon">
                                    <UserPlus size={26} />
                                </div>

                                <h4>Confirm Technician Assignment</h4>

                                <p>
                                    Are you sure you want to{' '}
                                    {selectedIssue.data.assigned_to ? 'reassign' : 'assign'} this issue
                                    to the selected technician?
                                </p>

                                <div className="admin-confirmation-details">
                                    <p>
                                        <strong>Issue ID:</strong> #{selectedIssue.data.id}
                                    </p>
                                    <p>
                                        <strong>Issue Title:</strong> {selectedIssue.data.title}
                                    </p>
                                    <p>
                                        <strong>Technician:</strong>{' '}
                                        {technicians.find(
                                            (technician) =>
                                                String(technician.id) === selectedTechnician
                                        )?.username || 'Selected technician'}
                                    </p>
                                </div>

                                {actionError && (
                                    <div className="dash-error-banner" role="alert">
                                        {actionError}
                                    </div>
                                )}

                                <div className="issue-form-actions">
                                    <button
                                        type="button"
                                        className="issue-cancel-btn"
                                        onClick={() => {
                                            setShowAssignConfirmation(false);
                                            setActionError('');
                                        }}
                                        disabled={isAssigning}
                                    >
                                        Go Back
                                    </button>

                                    <button
                                        type="button"
                                        className="dash-action-btn"
                                        onClick={handleConfirmAssignment}
                                        disabled={isAssigning}
                                    >
                                        {isAssigning ? 'Confirming...' : 'Confirm Assignment'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleAssignIssue} className="admin-assign-form">
                                <p>
                                    Assign issue <strong>#{selectedIssue.data.id}</strong> –{' '}
                                    {selectedIssue.data.title}
                                </p>

                                <label htmlFor="assign-technician">Select Technician</label>
                                <select
                                    id="assign-technician"
                                    value={selectedTechnician}
                                    onChange={(event) => setSelectedTechnician(event.target.value)}
                                    required
                                >
                                    <option value="">Choose a technician</option>
                                    {technicians.map((technician) => (
                                        <option key={technician.id} value={technician.id}>
                                            {technician.username}
                                            {technician.department ? ` — ${technician.department}` : ''}
                                        </option>
                                    ))}
                                </select>

                                {actionError && (
                                    <div className="dash-error-banner" role="alert">
                                        {actionError}
                                    </div>
                                )}

                                <div className="issue-form-actions">
                                    <button
                                        type="button"
                                        className="issue-cancel-btn"
                                        onClick={() => {
                                            setSelectedIssue(null);
                                            setShowAssignConfirmation(false);
                                        }}
                                        disabled={isAssigning}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="dash-action-btn"
                                        disabled={isAssigning || technicians.length === 0}
                                    >
                                        Continue
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                </div>
            )}
        </section>
    );
}

export default AdminIssueManagement;
