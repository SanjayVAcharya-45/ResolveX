import api from './api';

export const NOTIFICATIONS_UPDATED_EVENT = 'resolvex:notifications-updated';

export const NOTIFICATION_TYPE_LABELS = {
  NEW_ISSUE: 'New Issue',
  ISSUE_ASSIGNED: 'Issue Assigned',
  STATUS_UPDATED: 'Status Updated',
  NEW_COMMENT: 'New Comment',
};

const ROLE_ISSUE_ROUTES = {
  USER: '/dashboard/user/issues',
  TECHNICIAN: '/dashboard/technician/issues',
  ADMIN: '/dashboard/admin',
};

export function getIssueRouteForRole(role) {
  return ROLE_ISSUE_ROUTES[role] || null;
}

export function formatNotificationTime(isoString) {
  if (!isoString) {
    return '—';
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds >= 0 && diffSeconds < 60) {
    return 'Just now';
  }
  if (diffSeconds >= 60 && diffSeconds < 3600) {
    const mins = Math.floor(diffSeconds / 60);
    return `${mins}m ago`;
  }
  if (diffSeconds >= 3600 && diffSeconds < 86400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours}h ago`;
  }

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatNotificationFullDateTime(isoString) {
  if (!isoString) {
    return '—';
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getNotificationErrorMessage(
  error,
  fallback = 'Unable to load notifications right now. Please try again.'
) {
  if (!error.response) {
    return 'Unable to reach the server. Please verify the backend is running.';
  }

  return (
    error.response.data?.detail ||
    error.response.data?.error ||
    fallback
  );
}

export async function fetchNotifications({ page = 1, pageSize = 5 } = {}) {
  const response = await api.get('/notifications/', {
    params: {
      page,
      page_size: pageSize,
    },
  });
  return response.data;
}

export async function markNotificationAsRead(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read/`);
  return response.data;
}

export async function markAllNotificationsAsRead() {
  const response = await api.patch('/notifications/read-all/');
  return response.data;
}

export function emitNotificationsUpdated(detail = {}) {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, { detail }));
}
