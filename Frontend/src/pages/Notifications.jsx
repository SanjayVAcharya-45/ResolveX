import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/useAuth';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  NOTIFICATION_TYPE_LABELS,
  emitNotificationsUpdated,
  fetchNotifications,
  formatNotificationFullDateTime,
  getIssueRouteForRole,
  getNotificationErrorMessage,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notifications';

function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPrevPage, setHasPrevPage] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const [refreshCount, setRefreshCount] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [markingReadId, setMarkingReadId] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const role = user?.role || 'USER';

  useEffect(() => {
    let isMounted = true;

    async function loadPage() {
      try {
        const data = await fetchNotifications({
          page: currentPage,
          pageSize,
        });

        if (!isMounted) {
          return;
        }

        setNotifications(Array.isArray(data?.results) ? data.results : []);
        setTotalCount(data?.count ?? 0);
        setUnreadCount(data?.unread_count ?? 0);
        setHasNextPage(Boolean(data?.next));
        setHasPrevPage(Boolean(data?.previous));
        setErrorMessage('');
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            getNotificationErrorMessage(
              error,
              'Unable to load notifications right now. Please try again.'
            )
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadPage();

    return () => {
      isMounted = false;
    };
  }, [currentPage, pageSize, refreshCount]);

  useEffect(() => {
    const handleSync = (event) => {
      const { type, notificationId, unreadCount: nextUnreadCount } =
        event.detail || {};

      if (type === 'mark_one' && notificationId) {
        setNotifications((previous) =>
          previous.map((item) =>
            item.id === notificationId ? { ...item, is_read: true } : item
          )
        );
        if (typeof nextUnreadCount === 'number') {
          setUnreadCount(Math.max(0, nextUnreadCount));
        }
      } else if (type === 'mark_all') {
        setNotifications((previous) =>
          previous.map((item) => ({ ...item, is_read: true }))
        );
        setUnreadCount(0);
      }
    };

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
    };
  }, []);

  const handleRefresh = () => {
    setErrorMessage('');
    setActionError('');
    setIsLoading(true);
    setRefreshCount((previous) => previous + 1);
  };

  const handlePageChange = (nextPage) => {
    setErrorMessage('');
    setActionError('');
    setIsLoading(true);
    setCurrentPage(nextPage);
  };

  const handleMarkAsRead = async (notification, event) => {
    if (event) {
      event.stopPropagation();
    }

    if (notification.is_read || markingReadId === notification.id) {
      return true;
    }

    setMarkingReadId(notification.id);
    setActionError('');
    setActionSuccess('');

    try {
      await markNotificationAsRead(notification.id);
      const nextUnread = Math.max(0, unreadCount - 1);

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id ? { ...item, is_read: true } : item
        )
      );
      setUnreadCount(nextUnread);
      emitNotificationsUpdated({
        type: 'mark_one',
        notificationId: notification.id,
        unreadCount: nextUnread,
      });
      return true;
    } catch (error) {
      setActionError(
        getNotificationErrorMessage(
          error,
          'Unable to mark notification as read.'
        )
      );
      return false;
    } finally {
      setMarkingReadId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAllRead || unreadCount === 0) {
      return;
    }

    setMarkingAllRead(true);
    setActionError('');
    setActionSuccess('');

    try {
      const result = await markAllNotificationsAsRead();
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
      setUnreadCount(0);
      setActionSuccess(
        result?.message || 'All notifications marked as read.'
      );
      emitNotificationsUpdated({ type: 'mark_all', unreadCount: 0 });
    } catch (error) {
      setActionError(
        getNotificationErrorMessage(
          error,
          'Unable to mark all notifications as read.'
        )
      );
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleOpenRelatedIssue = async (notification) => {
    if (!notification.is_read) {
      await handleMarkAsRead(notification);
    }

    if (notification.issue == null) {
      return;
    }

    const targetRoute = getIssueRouteForRole(role);
    if (targetRoute) {
      navigate(targetRoute);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <DashboardLayout title="Notifications">
      <section className="dash-panel" aria-label="Notifications">
        <div className="dash-panel-header notif-page-header">
          <div>
            <div className="notif-page-title-row">
              <h2 className="dash-panel-title">All Notifications</h2>
              <span className="notif-unread-summary">
                {unreadCount} unread
              </span>
            </div>
            <p className="dash-panel-subtitle">
              Stay updated on issue assignments, status changes, and team comments.
            </p>
          </div>

          <div className="admin-technician-header-actions">
            <button
              type="button"
              className="issue-cancel-btn notif-header-btn"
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

            <button
              type="button"
              className="dash-action-btn"
              onClick={handleMarkAllRead}
              disabled={markingAllRead || unreadCount === 0 || isLoading}
            >
              <CheckCheck size={16} aria-hidden="true" />
              <span>
                {markingAllRead ? 'Marking All...' : 'Mark All as Read'}
              </span>
            </button>
          </div>
        </div>

        <div className="tech-panel-body">
          {actionSuccess && (
            <div className="dash-success-banner tech-banner" role="status">
              <CheckCheck size={17} aria-hidden="true" />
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

          {errorMessage ? (
            <div className="dash-state-card dash-state-card--error notif-state-card" role="alert">
              <AlertCircle size={26} className="dash-error-icon" aria-hidden="true" />
              <p className="dash-state-title">Could not load notifications</p>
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
            <div className="dash-state-card notif-state-card" role="status" aria-live="polite">
              <Loader2
                size={28}
                className="spin-icon route-loading-icon"
                aria-hidden="true"
              />
              <p className="dash-state-title">Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="dash-empty-state">
              <div className="dash-empty-icon" aria-hidden="true">
                <Bell size={24} />
              </div>
              <h3 className="dash-empty-title">No notifications yet</h3>
              <p className="dash-empty-subtitle">
                Updates about your reported or assigned issues will appear here.
              </p>
            </div>
          ) : (
            <>
              <ul className="notif-page-list">
                {notifications.map((item) => {
                  const typeKey = (item.notification_type || '').toLowerCase();
                  const isMarking = markingReadId === item.id;

                  return (
                    <li
                      key={item.id}
                      className={`notif-page-card${
                        item.is_read ? '' : ' notif-page-card--unread'
                      }`}
                    >
                      <div
                        className="notif-page-card-main"
                        onClick={() => handleOpenRelatedIssue(item)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            handleOpenRelatedIssue(item);
                          }
                        }}
                        role={item.issue != null ? 'button' : undefined}
                        tabIndex={item.issue != null ? 0 : undefined}
                      >
                        <div className="notif-page-card-meta">
                          <span
                            className={`notif-type-tag notif-type-tag--${typeKey}`}
                          >
                            {NOTIFICATION_TYPE_LABELS[item.notification_type] ||
                              item.notification_type}
                          </span>

                          <span
                            className={`notif-status-pill${
                              item.is_read
                                ? ' notif-status-pill--read'
                                : ' notif-status-pill--unread'
                            }`}
                          >
                            {item.is_read ? 'Read' : 'Unread'}
                          </span>

                          <span className="notif-page-time">
                            {formatNotificationFullDateTime(item.created_at)}
                          </span>
                        </div>

                        <p className="notif-page-message">{item.message}</p>

                        {item.issue != null && (
                          <span className="notif-issue-ref">
                            Issue #{item.issue}
                          </span>
                        )}
                      </div>

                      <div className="notif-page-card-actions">
                        {!item.is_read && (
                          <button
                            type="button"
                            className="issue-cancel-btn notif-row-btn"
                            onClick={(event) => handleMarkAsRead(item, event)}
                            disabled={isMarking}
                          >
                            {isMarking ? (
                              <Loader2
                                size={14}
                                className="spin-icon"
                                aria-hidden="true"
                              />
                            ) : (
                              <Check size={14} aria-hidden="true" />
                            )}
                            <span>{isMarking ? 'Marking...' : 'Mark as Read'}</span>
                          </button>
                        )}

                        {item.issue != null && (
                          <button
                            type="button"
                            className="dash-action-btn notif-row-btn"
                            onClick={() => handleOpenRelatedIssue(item)}
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                            <span>View Issue</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="admin-pagination">
                <span>
                  Showing {(currentPage - 1) * pageSize + 1}–
                  {Math.min(currentPage * pageSize, totalCount)} of {totalCount}{' '}
                  notifications
                </span>

                <div className="admin-pagination-actions">
                  <button
                    type="button"
                    className="issue-cancel-btn"
                    disabled={!hasPrevPage || currentPage <= 1 || isLoading}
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
                    disabled={!hasNextPage || currentPage >= totalPages || isLoading}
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
    </DashboardLayout>
  );
}

export default Notifications;
