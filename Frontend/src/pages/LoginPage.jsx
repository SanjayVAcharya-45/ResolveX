import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Lock, LogIn, User } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { getDashboardPathForRole, useAuth } from '../context/useAuth';

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (generalError) {
      setGeneralError('');
    }
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.username.trim()) {
      nextErrors.username = 'Username is required.';
    }

    if (!formData.password) {
      nextErrors.password = 'Password is required.';
    }

    return nextErrors;
  };

  const handleLoginError = (error) => {
    if (error.isProfileError) {
      setGeneralError(error.message);
      return;
    }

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

      Object.entries(data).forEach(([key, value]) => {
        const messages = Array.isArray(value) ? value.map(String) : [String(value)];
        if (key === 'username' || key === 'password') {
          nextFieldErrors[key] = messages;
        } else {
          nonFieldMessages.push(...messages);
        }
      });

      setErrors(nextFieldErrors);
      if (nonFieldMessages.length > 0) {
        setGeneralError(nonFieldMessages.join(' '));
      } else if (Object.keys(nextFieldErrors).length === 0) {
        setGeneralError('Please check your username and password and try again.');
      }
      return;
    }

    if (status === 401) {
      setGeneralError(
        data?.detail || 'Invalid username or password. Please try again.'
      );
      return;
    }

    setGeneralError(
      data?.detail ||
        data?.error ||
        'Sign in failed due to an unexpected error. Please try again.'
    );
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
      return;
    }

    setIsSubmitting(true);
    setErrors({});
    setGeneralError('');

    try {
      const profile = await login(formData.username, formData.password);
      const targetPath = getDashboardPathForRole(profile.role);

      if (!targetPath) {
        setGeneralError('Unable to determine dashboard for your account role.');
        return;
      }

      navigate(targetPath, { replace: true });
    } catch (error) {
      handleLoginError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Sign In"
      title="Welcome back"
      subtitle="Enter your ResolveX credentials to access your workspace."
    >
      {generalError && (
        <div className="status-banner status-banner--error" role="alert">
          <AlertCircle size={18} className="status-banner-icon" aria-hidden="true" />
          <span>{generalError}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormInput
          id="login-username"
          name="username"
          label="Username"
          value={formData.username}
          onChange={handleChange}
          placeholder="Enter your username"
          icon={User}
          error={errors.username}
          required
          disabled={isSubmitting}
          autoComplete="username"
        />

        <FormInput
          id="login-password"
          name="password"
          type="password"
          label="Password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Enter your password"
          icon={Lock}
          error={errors.password}
          required
          disabled={isSubmitting}
          autoComplete="current-password"
        />

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="spin-icon" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <LogIn size={18} aria-hidden="true" />
              <span>Sign In</span>
            </>
          )}
        </button>
      </form>

      <div className="auth-switch">
        <span>Don&apos;t have an account?</span>
        <Link to="/register" className="auth-switch-link">
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
