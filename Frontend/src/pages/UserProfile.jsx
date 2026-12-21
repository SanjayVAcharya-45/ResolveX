import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { getDashboardPathForRole, useAuth } from '../context/useAuth';
import api from '../services/api';

const ROLE_LABELS = {
  USER: 'Regular User',
  TECHNICIAN: 'Technician',
  ADMIN: 'Administrator',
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

function UserProfile() {
  const { user } = useAuth();

  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    phone: '',
    department: '',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const response = await api.get('/users/profile/');
        if (!isMounted) {
          return;
        }

        const data = response.data;
        setProfile(data);
        setFormData({
          phone: data?.phone ?? '',
          department: data?.department ?? '',
        });
        setLoadError('');
      } catch (error) {
        if (isMounted) {
          setLoadError(
            getErrorMessage(
              error,
              'Unable to load your profile details right now. Please try again.'
            )
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [refreshCount]);

  const handleRetry = () => {
    setLoadError('');
    setIsLoading(true);
    setRefreshCount((previous) => previous + 1);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (fieldErrors[name]) {
      setFieldErrors((previous) => ({
        ...previous,
        [name]: '',
      }));
    }

    if (saveError) {
      setSaveError('');
    }
    if (saveSuccess) {
      setSaveSuccess('');
    }
  };

  const validateForm = () => {
    const nextErrors = {};
    const trimmedPhone = formData.phone.trim();
    const trimmedDepartment = formData.department.trim();

    if (trimmedPhone && !/^\d+$/.test(trimmedPhone)) {
      nextErrors.phone = 'Phone number must contain digits only.';
    } else if (trimmedPhone.length > 15) {
      nextErrors.phone = 'Phone number must be 15 digits or fewer.';
    }

    if (trimmedDepartment.length > 100) {
      nextErrors.department = 'Department must be 100 characters or fewer.';
    }

    return nextErrors;
  };

  const handleSaveError = (error) => {
    if (!error.response) {
      setSaveError(
        'Unable to reach the server. Please check your connection and try again.'
      );
      return;
    }

    const { status, data } = error.response;

    if (status === 400 && data && typeof data === 'object' && !Array.isArray(data)) {
      const nextFieldErrors = {};
      const generalMessages = [];

      Object.entries(data).forEach(([key, value]) => {
        const message = Array.isArray(value) ? value.map(String).join(' ') : String(value);
        if (key === 'phone' || key === 'department') {
          nextFieldErrors[key] = message;
        } else {
          generalMessages.push(message);
        }
      });

      setFieldErrors(nextFieldErrors);

      if (generalMessages.length > 0) {
        setSaveError(generalMessages.join(' '));
      } else if (Object.keys(nextFieldErrors).length === 0) {
        setSaveError('Please review your profile details and try again.');
      }
      return;
    }

    setSaveError(
      getErrorMessage(error, 'Unable to update your profile. Please try again.')
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving || !profile) {
      return;
    }

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSaveError('');
      setSaveSuccess('');
      return;
    }

    const nextPhone = formData.phone.trim();
    const nextDepartment = formData.department.trim();
    const currentPhone = profile.phone ?? '';
    const currentDepartment = profile.department ?? '';

    const payload = {};
    if (nextPhone !== currentPhone) {
      payload.phone = nextPhone;
    }
    if (nextDepartment !== currentDepartment) {
      payload.department = nextDepartment;
    }

    if (Object.keys(payload).length === 0) {
      payload.phone = nextPhone;
      payload.department = nextDepartment;
    }

    setIsSaving(true);
    setFieldErrors({});
    setSaveError('');
    setSaveSuccess('');

    try {
      const response = await api.patch('/users/profile/', payload);
      const updatedProfile = response.data?.profile;

      if (updatedProfile) {
        setProfile(updatedProfile);
        setFormData({
          phone: updatedProfile.phone ?? '',
          department: updatedProfile.department ?? '',
        });
      } else {
        setRefreshCount((previous) => previous + 1);
      }

      setSaveSuccess(
        response.data?.message || 'Profile updated successfully.'
      );
    } catch (error) {
      handleSaveError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const dashboardPath = getDashboardPathForRole(profile?.role || user?.role);
  const displayRole = profile?.role || user?.role || 'USER';

  return (
    <DashboardLayout title="My Profile">
      <section className="dash-panel" aria-label="User Profile Settings">
        <div className="dash-panel-header">
          <div>
            <h2 className="dash-panel-title">My Profile &amp; Account Settings</h2>
            <p className="dash-panel-subtitle">
              View your account identity and keep your contact phone and department up
              to date.
            </p>
          </div>

          {dashboardPath && (
            <Link
              to={dashboardPath}
              className="issue-cancel-btn profile-back-link"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          )}
        </div>

        <div className="tech-panel-body">
          {isLoading ? (
            <div className="dash-state-card profile-state-card" role="status" aria-live="polite">
              <Loader2 size={28} className="spin-icon route-loading-icon" aria-hidden="true" />
              <p className="dash-state-title">Loading your profile...</p>
              <p className="dash-state-subtitle">
                Fetching your account details from the server.
              </p>
            </div>
          ) : loadError ? (
            <div
              className="dash-state-card dash-state-card--error profile-state-card"
              role="alert"
            >
              <AlertCircle size={28} className="dash-error-icon" aria-hidden="true" />
              <p className="dash-state-title">Could not load profile</p>
              <p className="dash-state-subtitle">{loadError}</p>
              <button type="button" className="dash-retry-btn" onClick={handleRetry}>
                <RefreshCw size={16} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            profile && (
              <div className="profile-content-grid">
                <aside className="profile-summary-card" aria-label="Account Identity">
                  <div className="profile-avatar-lg" aria-hidden="true">
                    {(profile.username?.[0] || 'U').toUpperCase()}
                  </div>

                  <h3 className="profile-summary-name">{profile.username}</h3>
                  <span className="dashboard-role-badge profile-role-badge">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{ROLE_LABELS[displayRole] || displayRole}</span>
                  </span>

                  <dl className="profile-readonly-list">
                    <div className="profile-readonly-item">
                      <dt>
                        <User size={14} aria-hidden="true" />
                        <span>Username</span>
                      </dt>
                      <dd>{profile.username}</dd>
                    </div>

                    <div className="profile-readonly-item">
                      <dt>
                        <Mail size={14} aria-hidden="true" />
                        <span>Email</span>
                      </dt>
                      <dd>{profile.email || '—'}</dd>
                    </div>

                    <div className="profile-readonly-item">
                      <dt>
                        <ShieldCheck size={14} aria-hidden="true" />
                        <span>Role</span>
                      </dt>
                      <dd>{displayRole}</dd>
                    </div>

                    <div className="profile-readonly-item">
                      <dt>
                        <Calendar size={14} aria-hidden="true" />
                        <span>Member Since</span>
                      </dt>
                      <dd>{formatDate(profile.created_at)}</dd>
                    </div>
                  </dl>
                </aside>

                <div className="profile-form-section">
                  {saveSuccess && (
                    <div className="dash-success-banner profile-banner" role="status">
                      <CheckCircle2 size={18} aria-hidden="true" />
                      <span>{saveSuccess}</span>
                      <button
                        type="button"
                        className="dash-banner-dismiss"
                        onClick={() => setSaveSuccess('')}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {saveError && (
                    <div className="dash-error-banner profile-banner" role="alert">
                      <AlertCircle size={18} aria-hidden="true" />
                      <span>{saveError}</span>
                      <button
                        type="button"
                        className="dash-banner-dismiss"
                        onClick={() => setSaveError('')}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="issue-form" noValidate>
                    <div className="issue-form-grid profile-form-grid">
                      <div className="issue-form-field">
                        <label htmlFor="profile-username">Username (Read-only)</label>
                        <input
                          id="profile-username"
                          type="text"
                          value={profile.username || ''}
                          readOnly
                          disabled
                          aria-readonly="true"
                        />
                      </div>

                      <div className="issue-form-field">
                        <label htmlFor="profile-role">Role (Read-only)</label>
                        <input
                          id="profile-role"
                          type="text"
                          value={displayRole}
                          readOnly
                          disabled
                          aria-readonly="true"
                        />
                      </div>

                      <div className="issue-form-field issue-form-field--full">
                        <label htmlFor="profile-email">Email Address (Read-only)</label>
                        <input
                          id="profile-email"
                          type="email"
                          value={profile.email || ''}
                          readOnly
                          disabled
                          aria-readonly="true"
                        />
                      </div>

                      <div className="issue-form-field">
                        <label htmlFor="profile-phone">
                          <Phone size={14} className="profile-label-icon" aria-hidden="true" />
                          <span>Phone</span>
                        </label>
                        <input
                          id="profile-phone"
                          type="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="Digits only (e.g. 9876543210)"
                          maxLength={15}
                          disabled={isSaving}
                          aria-invalid={Boolean(fieldErrors.phone)}
                        />
                        {fieldErrors.phone && (
                          <span className="field-error" role="alert">
                            <AlertCircle size={14} aria-hidden="true" />
                            <span>{fieldErrors.phone}</span>
                          </span>
                        )}
                      </div>

                      <div className="issue-form-field">
                        <label htmlFor="profile-department">
                          <Building2
                            size={14}
                            className="profile-label-icon"
                            aria-hidden="true"
                          />
                          <span>Department</span>
                        </label>
                        <input
                          id="profile-department"
                          type="text"
                          name="department"
                          value={formData.department}
                          onChange={handleChange}
                          placeholder="e.g. Computer Science"
                          maxLength={100}
                          disabled={isSaving}
                          aria-invalid={Boolean(fieldErrors.department)}
                        />
                        {fieldErrors.department && (
                          <span className="field-error" role="alert">
                            <AlertCircle size={14} aria-hidden="true" />
                            <span>{fieldErrors.department}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="issue-form-actions">
                      <button
                        type="submit"
                        className="dash-action-btn"
                        disabled={isSaving}
                      >
                        {isSaving ? (
                          <>
                            <Loader2 size={17} className="spin-icon" aria-hidden="true" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <Save size={17} aria-hidden="true" />
                            <span>Save Changes</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}

export default UserProfile;
