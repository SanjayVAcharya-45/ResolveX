import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import api from '../services/api';

const INITIAL_FORM = {
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  department: '',
};

const BACKEND_FIELD_MAP = {
  username: 'username',
  email: 'email',
  password: 'password',
  confirm_password: 'confirmPassword',
  phone: 'phone',
  department: 'department',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+\d\s()-]{7,15}$/;

function RegisterPage() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (generalError) {
      setGeneralError('');
    }
    if (successMessage) {
      setSuccessMessage('');
    }
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const username = formData.username.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const department = formData.department.trim();

    if (!username) {
      nextErrors.username = 'Username is required.';
    } else if (username.length < 3) {
      nextErrors.username = 'Username must be at least 3 characters.';
    }

    if (!email) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!formData.password) {
      nextErrors.password = 'Password is required.';
    } else if (formData.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (!formData.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (formData.password !== formData.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (phone && !PHONE_PATTERN.test(phone)) {
      nextErrors.phone = 'Enter a valid phone number (7–15 characters).';
    }

    if (department.length > 100) {
      nextErrors.department = 'Department must be 100 characters or fewer.';
    }

    return nextErrors;
  };

  const handleApiError = (error) => {
    if (!error.response) {
      setGeneralError(
        'Unable to reach the server. Please check that the backend is running and try again.'
      );
      return;
    }

    const { status, data } = error.response;

    if (status === 400 && data && typeof data === 'object' && !Array.isArray(data)) {
      const nextFieldErrors = {};
      const nonFieldMessages = [];

      Object.entries(data).forEach(([fieldKey, value]) => {
        const messages = Array.isArray(value) ? value.map(String) : [String(value)];
        const targetField = BACKEND_FIELD_MAP[fieldKey];

        if (targetField) {
          nextFieldErrors[targetField] = messages;
        } else {
          nonFieldMessages.push(...messages);
        }
      });

      setErrors(nextFieldErrors);

      if (nonFieldMessages.length > 0) {
        setGeneralError(nonFieldMessages.join(' '));
      } else if (Object.keys(nextFieldErrors).length === 0) {
        setGeneralError('Please review your registration details and try again.');
      }
      return;
    }

    const fallbackMessage =
      data?.detail ||
      data?.error ||
      data?.message ||
      'Registration failed due to an unexpected error. Please try again.';
    setGeneralError(fallbackMessage);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setGeneralError('');
      setSuccessMessage('');
      return;
    }

    const payload = {
      username: formData.username.trim(),
      email: formData.email.trim(),
      password: formData.password,
      confirm_password: formData.confirmPassword,
      phone: formData.phone.trim(),
      department: formData.department.trim(),
    };

    setIsSubmitting(true);
    setErrors({});
    setGeneralError('');
    setSuccessMessage('');

    try {
      const response = await api.post('/users/register/', payload);
      const message = response.data?.message || 'User registered successfully.';

      setSuccessMessage(message);
      setFormData(INITIAL_FORM);

      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
      redirectTimerRef.current = setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Create Account"
      title="Join ResolveX"
      subtitle="Register your account to report and track issues across your organization."
      wide
    >
      {successMessage && (
        <div className="status-banner status-banner--success" role="status">
          <CheckCircle2 size={18} className="status-banner-icon" aria-hidden="true" />
          <span>
            {successMessage} Redirecting to{' '}
            <Link to="/login" className="auth-switch-link" style={{ marginLeft: 0 }}>
              Sign In
            </Link>
            ...
          </span>
        </div>
      )}

      {generalError && (
        <div className="status-banner status-banner--error" role="alert">
          <AlertCircle size={18} className="status-banner-icon" aria-hidden="true" />
          <span>{generalError}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid-2">
          <FormInput
            id="register-username"
            name="username"
            label="Username"
            value={formData.username}
            onChange={handleChange}
            placeholder="e.g. alex.morgan"
            icon={User}
            error={errors.username}
            required
            disabled={isSubmitting}
            autoComplete="username"
          />

          <FormInput
            id="register-email"
            name="email"
            type="email"
            label="Email Address"
            value={formData.email}
            onChange={handleChange}
            placeholder="name@company.com"
            icon={Mail}
            error={errors.email}
            required
            disabled={isSubmitting}
            autoComplete="email"
          />
        </div>

        <div className="form-grid-2">
          <FormInput
            id="register-password"
            name="password"
            type="password"
            label="Password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Minimum 8 characters"
            icon={Lock}
            error={errors.password}
            required
            disabled={isSubmitting}
            autoComplete="new-password"
          />

          <FormInput
            id="register-confirm-password"
            name="confirmPassword"
            type="password"
            label="Confirm Password"
            value={formData.confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter password"
            icon={Lock}
            error={errors.confirmPassword}
            required
            disabled={isSubmitting}
            autoComplete="new-password"
          />
        </div>

        <div className="form-grid-2">
          <FormInput
            id="register-phone"
            name="phone"
            type="tel"
            label="Phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="5551234567"
            icon={Phone}
            error={errors.phone}
            optional
            disabled={isSubmitting}
            maxLength={15}
            autoComplete="tel"
          />

          <FormInput
            id="register-department"
            name="department"
            label="Department"
            value={formData.department}
            onChange={handleChange}
            placeholder="e.g. Engineering"
            icon={Building2}
            error={errors.department}
            optional
            disabled={isSubmitting}
            maxLength={100}
            autoComplete="organization-title"
          />
        </div>

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="spin-icon" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <UserPlus size={18} aria-hidden="true" />
              <span>Create Account</span>
            </>
          )}
        </button>
      </form>

      <div className="auth-switch">
        <span>Already have an account?</span>
        <Link to="/login" className="auth-switch-link">
          Sign in
        </Link>
      </div>
    </AuthLayout>
  );
}

export default RegisterPage;
