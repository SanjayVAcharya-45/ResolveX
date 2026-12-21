
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { getDashboardPathForRole, useAuth } from '../context/useAuth';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  NOTIFICATION_TYPE_LABELS,
  emitNotificationsUpdated,
  fetchNotifications,
  formatNotificationTime,
  getIssueRouteForRole,
  getNotificationErrorMessage,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notifications';

const ROLE_NAV_CONFIG = {
  USER: [
    {
      label: 'Dashboard',
      to: '/dashboard/user',
      icon: LayoutDashboard,
      end: true,
    },
    {
      label: 'My Issues',
      to: '/dashboard/user/issues',
      icon: ClipboardList,
    },
    {
      label: 'Report Issue',
      to: '/dashboard/user/report',
      icon: PlusCircle,
    },
    {
      label: 'Profile',
      to: '/profile',
      icon: User,
    },
  ],

  TECHNICIAN: [
    {
      label: 'Dashboard',
      to: '/dashboard/technician',
      icon: LayoutDashboard,
      end: true,
    },
    {
      label: 'Assigned Issues',
      to: '/dashboard/technician/issues',
      icon: Wrench,
    },
    {
      label: 'Profile',
      to: '/profile',
      icon: User,
    },
  ],

  ADMIN: [
    {
      label: 'Dashboard',
      to: '/dashboard/admin',
      icon: LayoutDashboard,
      end: true,
    },
    {
      label: 'All Issues',
      icon: ClipboardList,
      sectionId: 'issue-management',
    },
    {
      label: 'Technicians',
      icon: Users,
      sectionId: 'technician-management',
    },
    {
      label: 'Users',
      icon: Users,
      sectionId: 'user-management',
    },
    {
      label: 'Profile',
      to: '/profile',
      icon: User,
    },
  ],
};

function DashboardLayout({ title, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notificationContainerRef = useRef(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [markingReadId, setMarkingReadId] = useState(null);

  const role = user?.role || 'USER';
  const userKey = user?.username || '';

  const loadHeaderNotifications = useCallback(async () => {
    if (!userKey) {
      return;
    }

    setNotificationsLoading(true);
    setNotificationsError('');

    try {
      const data = await fetchNotifications({ page: 1, pageSize: 5 });
      setNotifications(Array.isArray(data?.results) ? data.results.slice(0, 5) : []);
      setUnreadCount(data?.unread_count ?? 0);
    } catch (error) {
      setNotificationsError(
        getNotificationErrorMessage(error, 'Unable to load notifications.')
      );
    } finally {
      setNotificationsLoading(false);
    }
  }, [userKey]);

  useEffect(() => {
    if (!userKey) {
      return undefined;
    }

    let isMounted = true;

    async function initNotifications() {
      setNotificationsLoading(true);
      try {
        const data = await fetchNotifications({ page: 1, pageSize: 5 });
        if (isMounted) {
          setNotifications(
            Array.isArray(data?.results) ? data.results.slice(0, 5) : []
          );
          setUnreadCount(data?.unread_count ?? 0);
          setNotificationsError('');
        }
      } catch (error) {
        if (isMounted) {
          setNotificationsError(
            getNotificationErrorMessage(error, 'Unable to load notifications.')
          );
        }
      } finally {
        if (isMounted) {
          setNotificationsLoading(false);
        }
      }
    }

    initNotifications();

    return () => {
      isMounted = false;
    };
  }, [userKey]);

  useEffect(() => {
    const handleNotificationsUpdated = (event) => {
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
        } else {
          setUnreadCount((previous) => Math.max(0, previous - 1));
        }
      } else if (type === 'mark_all') {
        setNotifications((previous) =>
          previous.map((item) => ({ ...item, is_read: true }))
        );
        setUnreadCount(0);
      } else if (typeof nextUnreadCount === 'number') {
        setUnreadCount(Math.max(0, nextUnreadCount));
      }
    };

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotificationsUpdated);
    return () => {
      window.removeEventListener(
        NOTIFICATIONS_UPDATED_EVENT,
        handleNotificationsUpdated
      );
    };
  }, []);

  useEffect(() => {
    if (!dropdownOpen) {
      return undefined;
    }

    const handleClickOutside = (event) => {
      if (
        notificationContainerRef.current &&
        !notificationContainerRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [dropdownOpen]);

  const navItems = ROLE_NAV_CONFIG[role] || [
    {
      label: 'Dashboard',
      to: getDashboardPathForRole(role) || '/login',
      icon: LayoutDashboard,
      end: true,
    },
  ];

  const handleLogout = () => {
    setDropdownOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  const handleToggleDropdown = () => {
    setDropdownOpen((previous) => !previous);
  };

  const handleMarkSingleRead = async (notification, event) => {
    if (event) {
      event.stopPropagation();
    }
    if (notification.is_read || markingReadId === notification.id) {
      return false;
    }

    setMarkingReadId(notification.id);
    setNotificationsError('');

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
      setNotificationsError(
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
    setNotificationsError('');

    try {
      await markAllNotificationsAsRead();
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
      setUnreadCount(0);
      emitNotificationsUpdated({ type: 'mark_all', unreadCount: 0 });
    } catch (error) {
      setNotificationsError(
        getNotificationErrorMessage(
          error,
          'Unable to mark all notifications as read.'
        )
      );
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      await handleMarkSingleRead(notification);
    }

    setDropdownOpen(false);

    if (notification.issue == null) {
      return;
    }

    const targetRoute = getIssueRouteForRole(role);
    if (!targetRoute) {
      return;
    }

    if (role === 'ADMIN' && location.pathname === '/dashboard/admin') {
      const issueSection = document.getElementById('issue-management');
      if (issueSection) {
        issueSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    navigate(targetRoute);
  };

  const handleSectionNavigation = (sectionId) => {
    const section = document.getElementById(sectionId);

    if (section) {
      section.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }

    closeSidebar();
  };

  return (
    <div className="dash-layout">
      {sidebarOpen && (
        <div
          className="dash-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        className={`dash-sidebar${sidebarOpen ? ' dash-sidebar--open' : ''}`}
        aria-label="Primary Navigation"
      >
        <div className="dash-sidebar-top">
          <div className="brand-header">
            <div className="brand-logo" aria-hidden="true">
              <ShieldCheck size={20} />
            </div>

            <div>
              <div className="brand-name">ResolveX</div>
              <div className="brand-tagline">Smart Issue Platform</div>
            </div>
          </div>

          <button
            type="button"
            className="dash-sidebar-close"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="dash-nav">
          <div className="dash-nav-heading">Workspace</div>

          <ul className="dash-nav-list">
            {navItems.map((item) => {
              const Icon = item.icon;

              // Items that are not implemented yet
              if (item.comingSoon) {
                return (
                  <li key={item.label}>
                    <span
                      className="dash-nav-item dash-nav-item--disabled"
                      title="Coming in a future step"
                    >
                      <Icon size={18} aria-hidden="true" />

                      <span className="dash-nav-label">
                        {item.label}
                      </span>

                      <span className="dash-nav-pill">Soon</span>
                    </span>
                  </li>
                );
              }

              // Navigate to a section within the current dashboard
              if (item.sectionId) {
                return (
                  <li key={item.sectionId}>
                    <button
                      type="button"
                      className="dash-nav-item dash-nav-section-btn"
                      onClick={() =>
                        handleSectionNavigation(item.sectionId)
                      }
                      aria-controls={item.sectionId}
                    >
                      <Icon size={18} aria-hidden="true" />

                      <span className="dash-nav-label">
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              }

              // Normal dashboard navigation
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={closeSidebar}
                    className={({ isActive }) =>
                      `dash-nav-item${isActive ? ' dash-nav-item--active' : ''
                      }`
                    }
                  >
                    <Icon size={18} aria-hidden="true" />

                    <span className="dash-nav-label">
                      {item.label}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="dash-sidebar-footer">
          <div className="dash-user-card">
            <div className="dash-user-avatar" aria-hidden="true">
              {(user?.username?.[0] || 'U').toUpperCase()}
            </div>

            <div className="dash-user-meta">
              <div className="dash-user-name">
                {user?.username || 'User'}
              </div>

              <div className="dash-user-role">
                {role}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="dash-main-area">
        <header className="dash-topbar">
          <div className="dash-topbar-left">
            <button
              type="button"
              className="dash-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>

            <h1 className="dash-page-title">{title}</h1>
          </div>

          <div className="dash-topbar-right">
            <div className="notif-menu-container" ref={notificationContainerRef}>
              <button
                type="button"
                className="notif-bell-btn"
                onClick={handleToggleDropdown}
                aria-label={`Notifications${
                  unreadCount > 0 ? ` (${unreadCount} unread)` : ''
                }`}
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
              >
                <Bell size={19} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="notif-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {dropdownOpen && (
                <section
                  className="notif-dropdown"
                  aria-label="Recent Notifications"
                >
                  <div className="notif-dropdown-header">
                    <div className="notif-dropdown-title-row">
                      <h2 className="notif-dropdown-title">Notifications</h2>
                      {unreadCount > 0 && (
                        <span className="notif-unread-pill">
                          {unreadCount} unread
                        </span>
                      )}
                    </div>

                    <div className="notif-dropdown-actions">
                      <button
                        type="button"
                        className="notif-icon-action"
                        onClick={loadHeaderNotifications}
                        disabled={notificationsLoading}
                        title="Refresh notifications"
                        aria-label="Refresh notifications"
                      >
                        <RefreshCw
                          size={14}
                          className={notificationsLoading ? 'spin-icon' : ''}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        className="notif-mark-all-btn"
                        onClick={handleMarkAllRead}
                        disabled={markingAllRead || unreadCount === 0}
                      >
                        <CheckCheck size={14} aria-hidden="true" />
                        <span>
                          {markingAllRead ? 'Marking...' : 'Mark All as Read'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {notificationsLoading ? (
                    <div className="notif-dropdown-state" role="status">
                      <Loader2
                        size={20}
                        className="spin-icon route-loading-icon"
                        aria-hidden="true"
                      />
                      <span>Loading notifications...</span>
                    </div>
                  ) : notificationsError ? (
                    <div className="notif-dropdown-error" role="alert">
                      <AlertCircle size={17} aria-hidden="true" />
                      <span>{notificationsError}</span>
                      <button
                        type="button"
                        className="notif-retry-link"
                        onClick={loadHeaderNotifications}
                      >
                        Retry
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="notif-dropdown-state">
                      <Bell size={20} aria-hidden="true" />
                      <span>No notifications yet.</span>
                    </div>
                  ) : (
                    <ul className="notif-dropdown-list">
                      {notifications.map((item) => (
                        <li
                          key={item.id}
                          className={`notif-dropdown-item${
                            item.is_read ? '' : ' notif-dropdown-item--unread'
                          }`}
                        >
                          <button
                            type="button"
                            className="notif-item-trigger"
                            onClick={() => handleNotificationClick(item)}
                          >
                            <div className="notif-item-top">
                              <span className="notif-type-tag">
                                {NOTIFICATION_TYPE_LABELS[item.notification_type] ||
                                  item.notification_type}
                              </span>
                              <span className="notif-item-time">
                                {formatNotificationTime(item.created_at)}
                              </span>
                            </div>

                            <p className="notif-item-message">{item.message}</p>
                          </button>

                          {!item.is_read && (
                            <button
                              type="button"
                              className="notif-item-read-btn"
                              onClick={(event) => handleMarkSingleRead(item, event)}
                              disabled={markingReadId === item.id}
                              title="Mark as read"
                              aria-label="Mark notification as read"
                            >
                              {markingReadId === item.id ? (
                                <Loader2
                                  size={13}
                                  className="spin-icon"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Check size={13} aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="notif-dropdown-footer">
                    <Link
                      to="/notifications"
                      className="notif-view-all-link"
                      onClick={() => setDropdownOpen(false)}
                    >
                      View All Notifications
                    </Link>
                  </div>
                </section>
              )}
            </div>

            <div className="dash-account-pill">
              <span className="dash-account-name">
                {user?.username || 'User'}
              </span>

              <span className="dash-account-role">
                {role}
              </span>
            </div>

            <button
              type="button"
              className="dash-logout-btn"
              onClick={handleLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="dash-content">
          {children}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
