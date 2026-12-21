import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PlusCircle,
  RotateCcw,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../services/api';

const ISSUE_CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Network / Wi-Fi',
  'Computer / Hardware',
  'Projector / Audio-Visual',
  'Furniture',
  'Air Conditioning',
  'Other',
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

const INITIAL_FORM = {
  title: '',
  description: '',
  category: '',
  location: '',
  priority: 'MEDIUM',
};

const KNOWN_FIELDS = new Set([
  'title',
  'description',
  'category',
  'location',
  'priority',
]);

function UserReportIssue() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submissionError, setSubmissionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [createdIssue, setCreatedIssue] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    if (submissionError) {
      setSubmissionError('');
    }
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!formData.title.trim()) {
      nextErrors.title = 'Issue title is required.';
    } else if (formData.title.trim().length > 200) {
      nextErrors.title = 'Issue title must be 200 characters or fewer.';
    }

    if (!formData.category) {
      nextErrors.category = 'Please select a category.';
    }

    if (!formData.location.trim()) {
      nextErrors.location = 'Location is required.';
    } else if (formData.location.trim().length > 200) {
      nextErrors.location = 'Location must be 200 characters or fewer.';
    }

    if (!formData.description.trim()) {
      nextErrors.description = 'Description is required.';
    }

    if (!formData.priority) {
      nextErrors.priority = 'Please select a priority level.';
    }

    return nextErrors;
  };

  const handleApiError = (error) => {
    if (!error.response) {
      setSubmissionError(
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
        if (KNOWN_FIELDS.has(key)) {
          nextFieldErrors[key] = message;
        } else {
          generalMessages.push(message);
        }
      });

      setFieldErrors(nextFieldErrors);

      if (generalMessages.length > 0) {
        setSubmissionError(generalMessages.join(' '));
      } else if (Object.keys(nextFieldErrors).length === 0) {
        setSubmissionError('Please review the highlighted fields and try again.');
      }
      return;
    }

    setSubmissionError(
      data?.detail ||
      data?.error ||
      data?.message ||
      'Unable to submit your issue. Please try again.'
    );
  };

  const handleReset = () => {
    if (isSubmitting) return;
    setFormData(INITIAL_FORM);
    setFieldErrors({});
    setSubmissionError('');
    setSuccessMessage('');
    setCreatedIssue(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSubmissionError('');
      setSuccessMessage('');
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      location: formData.location.trim(),
      priority: formData.priority,
    };

    setIsSubmitting(true);
    setFieldErrors({});
    setSubmissionError('');
    setSuccessMessage('');
    setCreatedIssue(null);

    try {
      const response = await api.post('/issues/', payload);
      setSuccessMessage(
        response.data?.message || 'Issue reported successfully.'
      );
      setCreatedIssue(response.data?.issue || null);
      setFormData(INITIAL_FORM);
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Report New Issue">
      <section className="dash-panel" aria-label="Report New Issue">
        <div className="dash-panel-header">
          <div>
            <h2 className="dash-panel-title">Report a New Issue</h2>
            <p className="dash-panel-subtitle">
              Provide accurate details so the administration and technical team can
              assign and resolve your issue promptly.
            </p>
          </div>

          <div className="admin-technician-header-actions">
            <Link
              to="/dashboard/user"
              className="issue-cancel-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>User Dashboard</span>
            </Link>

            <Link
              to="/dashboard/user/issues"
              className="issue-cancel-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                textDecoration: 'none',
              }}
            >
              <ClipboardList size={16} aria-hidden="true" />
              <span>My Issues</span>
            </Link>
          </div>
        </div>

        <div className="tech-panel-body">
          {successMessage && (
            <div className="dash-success-banner" role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                {successMessage}
                {createdIssue?.id ? ` (Issue #${createdIssue.id})` : ''}{' '}
                <Link
                  to="/dashboard/user/issues"
                  style={{ fontWeight: 700, marginLeft: '6px' }}
                >
                  View in My Issues
                </Link>
              </span>
              <button
                type="button"
                className="dash-banner-dismiss"
                onClick={() => {
                  setSuccessMessage('');
                  setCreatedIssue(null);
                }}
              >
                Dismiss
              </button>
            </div>
          )}

          {submissionError && (
            <div className="dash-error-banner" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{submissionError}</span>
              <button
                type="button"
                className="dash-banner-dismiss"
                onClick={() => setSubmissionError('')}
              >
                Dismiss
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="issue-form" noValidate>
            <div className="issue-form-grid">
              <div className="issue-form-field issue-form-field--full">
                <label htmlFor="report-issue-title">Issue Title *</label>
                <input
                  id="report-issue-title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Projector not working"
                  maxLength={200}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.title)}
                  required
                />
                {fieldErrors.title && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{fieldErrors.title}</span>
                  </span>
                )}
              </div>

              <div className="issue-form-field">
                <label htmlFor="report-issue-category">Category *</label>
                <select
                  id="report-issue-category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.category)}
                  required
                >
                  <option value="">Select a category</option>
                  {ISSUE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{fieldErrors.category}</span>
                  </span>
                )}
              </div>

              <div className="issue-form-field">
                <label htmlFor="report-issue-location">Location *</label>
                <input
                  id="report-issue-location"
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="e.g. Block A, Room 204"
                  maxLength={200}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.location)}
                  required
                />
                {fieldErrors.location && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{fieldErrors.location}</span>
                  </span>
                )}
              </div>

              <div className="issue-form-field">
                <label htmlFor="report-issue-priority">Priority</label>
                <select
                  id="report-issue-priority"
                  name="priority"
                  value={formData.priority}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.priority)}
                >
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.priority && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{fieldErrors.priority}</span>
                  </span>
                )}
              </div>

              <div className="issue-form-field issue-form-field--full">
                <label htmlFor="report-issue-description">Description *</label>
                <textarea
                  id="report-issue-description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Explain the issue in detail..."
                  rows={5}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.description)}
                  required
                />
                {fieldErrors.description && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{fieldErrors.description}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="issue-form-actions">
              <button
                type="button"
                className="issue-cancel-btn"
                onClick={handleReset}
                disabled={isSubmitting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Reset Form</span>
              </button>

              <button
                type="submit"
                className="dash-action-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={17} className="spin-icon" aria-hidden="true" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle size={17} aria-hidden="true" />
                    <span>Submit Issue</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default UserReportIssue;
