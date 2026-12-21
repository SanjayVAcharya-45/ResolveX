import { useCallback, useEffect, useState } from 'react';
import api, {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setOnSessionExpired,
  setTokens,
} from '../services/api';
import { AuthContext, getDashboardPathForRole } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
    });

    let isMounted = true;

    async function restoreSession() {
      const accessToken = getAccessToken();
      const refreshToken = getRefreshToken();

      if (!accessToken && !refreshToken) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const response = await api.get('/users/profile/');
        if (isMounted) {
          if (response.data?.role) {
            setUser(response.data);
          } else {
            clearTokens();
            setUser(null);
          }
        }
      } catch {
        clearTokens();
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
      setOnSessionExpired(null);
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const tokenResponse = await api.post('/users/login/', {
      username: username.trim(),
      password,
    });

    const { access, refresh } = tokenResponse.data || {};
    if (!access || !refresh) {
      throw new Error('Authentication server did not return valid tokens.');
    }

    setTokens(access, refresh);

    try {
      const profileResponse = await api.get('/users/profile/');
      const profile = profileResponse.data;

      if (!profile?.role || !getDashboardPathForRole(profile.role)) {
        clearTokens();
        setUser(null);
        const roleError = new Error(
          'Your account does not have a recognized role assigned. Contact an administrator.'
        );
        roleError.isProfileError = true;
        throw roleError;
      }

      setUser(profile);
      return profile;
    } catch (profileError) {
      clearTokens();
      setUser(null);

      if (profileError.response?.status === 404) {
        const missingProfileError = new Error(
          'No UserProfile found for this account. If this is a superuser account, an ADMIN UserProfile must exist in the database for role-based login.'
        );
        missingProfileError.isProfileError = true;
        throw missingProfileError;
      }

      throw profileError;
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
