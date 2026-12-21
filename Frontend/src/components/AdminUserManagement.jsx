import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import api from '../services/api';

const ROLE_LABELS = {
  USER: 'User',
  TECHNICIAN: 'Technician',
  ADMIN: 'Admin',
};

const EMPTY_FILTERS = {
  search: '',
  department: '',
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

  return (
    error.response.data?.detail ||
    error.response.data?.error ||
    fallback
  );
}

function AdminUserManagement() {
  const activeUserIdRef = useRef(null);

  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const [refreshCount, setRefreshCount] = useState(0);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);

  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadUsers() {
      try {
        const params = {
          page: currentPage,
          page_size: pageSize,
        };

        if (appliedFilters.search.trim()) {
          params.search = appliedFilters.search.trim();
        }
        if (appliedFilters.department.trim()) {
          params.department = appliedFilters.department.trim();
        }

        const response = await api.get('/users/admin/all/', { params });

        if (!isMounted) {
          return;
        }

        setUsers(Array.isArray(response.data?.results) ? response.data.results : []);
        setTotalCount(response.data?.count ?? 0);
        setErrorMessage('');
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            getErrorMessage(error, 'Unable to load registered users right now.')
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadUsers();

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
    setErrorMessage('');
    setIsLoading(true);
    setCurrentPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(EMPTY_FILTERS);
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

  const closeDetailModal = () => {
    activeUserIdRef.current = null;
    setDetailModal(null);
  };

  const handleViewUserDetails = async (targetUser) => {
    const targetId = targetUser.id;
    activeUserIdRef.current = targetId;
    setDetailModal({
      loading: true,
      error: '',
      data: null,
      target: targetUser,
    });

    try {
      const response = await api.get('/users/admin/all/', {
        params: {
          search: targetUser.username,
          page_size: 50,
        },
      });

      if (activeUserIdRef.current !== targetId) {
        return;
      }

      const results = Array.isArray(response.data?.results)
        ? response.data.results
        : [];
      const matchedUser = results.find((item) => item.id === targetId);

      if (!matchedUser) {
        setDetailModal({
          loading: false,
          error: 'User details could not be found.',
          data: null,
          target: targetUser,
        });
        return;
      }

      setDetailModal({
        loading: false,
        error: '',
        data: matchedUser,
        target: targetUser,
      });
    } catch (error) {
      if (activeUserIdRef.current !== targetId) {
        return;
      }
      setDetailModal({
        loading: false,
        error: getErrorMessage(error, 'Unable to load user details. Please try again.'),
        data: null,
        target: targetUser,
      });
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const hasActiveFilters = Boolean(
    appliedFilters.search.trim() || appliedFilters.department.trim()
  );

  return (
    <section className="dash-panel admin-user-management" id="user-management">
      <div className="dash-panel-header">
        <div>
          <h3 className="dash-panel-title">User Management</h3>
          <p className="dash-panel-subtitle">
            View, search, and filter registered accounts across the platform.
          </p>
        </div>

        <button
          type="button"
          className="dash-retry-btn tech-header-refresh"
          onClick={handleRefresh}
          disabled={isLoading}
        >
          <RefreshCw
            size={15}
            className={isLoading ? 'spin-icon' : ''}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      <div className="tech-panel-body">
        <form className="admin-user-filter-form" onSubmit={handleApplyFilters}>
          <div className="admin-filter-field">
            <label htmlFor="admin-user-search">Search users</label>
            <input
              id="admin-user-search"
              name="search"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="Search by username or email"
            />
          </div>

          <div className="admin-filter-field">
            <label htmlFor="admin-user-department">Department</label>
            <input
              id="admin-user-department"
              name="department"
              value={filters.department}
              onChange={handleFilterChange}
              placeholder="Filter by department"
            />
          </div>

          <div className="admin-user-filter-actions">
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
            <p className="dash-state-title">Could not load users</p>
            <p className="dash-state-subtitle">{errorMessage}</p>
            <button type="button" className="dash-retry-btn" onClick={handleRefresh}>
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : isLoading ? (
          <div className="dash-state-card" role="status" aria-live="polite">
            <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
            <p className="dash-state-title">Loading registered users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="dash-empty-state">
            <div className="dash-empty-icon" aria-hidden="true">
              <Users size={24} />
            </div>
            <h4 className="dash-empty-title">
              {hasActiveFilters ? 'No matching users found' : 'No registered users found'}
            </h4>
            <p className="dash-empty-subtitle">
              {hasActiveFilters
                ? 'Try changing your username, email, or department filter.'
                : 'Registered accounts will appear here.'}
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
                    <th>ID</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Department</th>
                    <th>Phone</th>
                    <th>Registration Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => (
                    <tr key={item.id}>
                      <td className="cell-id">#{item.id}</td>
                      <td className="cell-title">{item.username}</td>
                      <td>{item.email || '—'}</td>
                      <td>{item.department || '—'}</td>
                      <td>{item.phone || '—'}</td>
                      <td className="cell-date">{formatDate(item.date_joined)}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="View user details"
                          aria-label={`View user ${item.username}`}
                          onClick={() => handleViewUserDetails(item)}
                        >
                          <Eye size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span>
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, totalCount)} of {totalCount} users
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

      {detailModal && (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            if (!detailModal.loading) {
              closeDetailModal();
            }
          }}
        >
          <section
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-user-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3 id="admin-user-modal-title">User Details</h3>

              <button
                type="button"
                className="issue-form-close"
                onClick={closeDetailModal}
                aria-label="Close user details"
              >
                <X size={20} />
              </button>
            </div>

            {detailModal.loading ? (
              <div className="dash-state-card" role="status">
                <Loader2 size={26} className="spin-icon route-loading-icon" aria-hidden="true" />
                <p className="dash-state-title">Loading user details...</p>
              </div>
            ) : detailModal.error ? (
              <div className="dash-state-card dash-state-card--error" role="alert">
                <AlertCircle size={26} className="dash-error-icon" aria-hidden="true" />
                <p className="dash-state-title">Could not load user details</p>
                <p className="dash-state-subtitle">{detailModal.error}</p>
                <div className="issue-form-actions">
                  <button
                    type="button"
                    className="dash-retry-btn"
                    onClick={() => handleViewUserDetails(detailModal.target)}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="button"
                    className="issue-cancel-btn"
                    onClick={closeDetailModal}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              detailModal.data && (
                <>
                  <div className="admin-issue-details">
                    <p>
                      <strong>User ID:</strong> #{detailModal.data.id}
                    </p>
                    <p>
                      <strong>Username:</strong> {detailModal.data.username}
                    </p>
                    <p>
                      <strong>Email:</strong> {detailModal.data.email || 'Not provided'}
                    </p>
                    <p>
                      <strong>Role:</strong>{' '}
                      {ROLE_LABELS[detailModal.data.role] ||
                        detailModal.data.role ||
                        'Not assigned'}
                    </p>
                    <p>
                      <strong>Phone:</strong> {detailModal.data.phone || 'Not provided'}
                    </p>
                    <p>
                      <strong>Department:</strong>{' '}
                      {detailModal.data.department || 'Not provided'}
                    </p>
                    <p>
                      <strong>Registration Date:</strong>{' '}
                      {formatDateTime(detailModal.data.date_joined)}
                    </p>
                  </div>

                  <div className="issue-form-actions">
                    <button
                      type="button"
                      className="issue-cancel-btn"
                      onClick={closeDetailModal}
                    >
                      Close
                    </button>
                  </div>
                </>
              )
            )}
          </section>
        </div>
      )}
    </section>
  );
}

export default AdminUserManagement;
