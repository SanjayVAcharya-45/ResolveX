import { createContext, useContext } from 'react';

export const ROLE_DASHBOARD_PATHS = {
  USER: '/dashboard/user',
  TECHNICIAN: '/dashboard/technician',
  ADMIN: '/dashboard/admin',
};

export function getDashboardPathForRole(role) {
  return ROLE_DASHBOARD_PATHS[role] || null;
}

export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
