
import { useEffect, useState } from 'react';
import {
    Loader2,
    Plus,
    RefreshCw,
    Users,
    X,
} from 'lucide-react';
import api from '../services/api';

const EMPTY_FORM = {
    username: '',
    email: '',
    password: '',
    confirm_password: '',
    phone: '',
    department: '',
};

const getErrorMessage = (error) => {
    const data = error.response?.data;

    if (!data) {
        return 'Something went wrong. Please try again.';
    }

    if (typeof data === 'string') {
        return data;
    }

    if (data.detail) {
        return data.detail;
    }

    if (data.error) {
        return data.error;
    }

    return Object.entries(data)
        .map(([field, messages]) => {
            const message = Array.isArray(messages)
                ? messages.join(' ')
                : String(messages);

            return `${field.replaceAll('_', ' ')}: ${message}`;
        })
        .join('\n');
};

function AdminTechnicianManagement() {
    const [technicians, setTechnicians] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [refreshCount, setRefreshCount] = useState(0);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [formErrors, setFormErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [isCreating, setIsCreating] = useState(false);


    useEffect(() => {
        let ignore = false;

        const loadTechnicians = async () => {
            try {
                const response = await api.get('/users/technicians/');

                if (!ignore) {
                    setTechnicians(response.data);
                    setError('');
                }
            } catch (err) {
                if (!ignore) {
                    setError(getErrorMessage(err));
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        };

        loadTechnicians();

        return () => {
            ignore = true;
        };
    }, [refreshCount]);

    const handleRefresh = () => {
        setLoading(true);
        setError('');
        setRefreshCount((count) => count + 1);
    };

    const handleInputChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));

        setFormErrors((previous) => ({
            ...previous,
            [name]: '',
        }));

        setFormError('');
    };

    const getFieldError = (field) => {
        const value = formErrors[field];
        return Array.isArray(value) ? value.join(' ') : value;
    };


    const closeCreateModal = () => {
        if (isCreating) return;

        setShowCreateModal(false);
        setFormData(EMPTY_FORM);
        setFormErrors({});
        setFormError('');
    };

    const handleCreateTechnician = async (event) => {
        event.preventDefault();

        setFormErrors({});
        setFormError('');
        setSuccessMessage('');

        if (formData.password !== formData.confirm_password) {
            setFormErrors({
                confirm_password: 'Passwords do not match.',
            });
            return;
        }

        try {
            setIsCreating(true);

            const response = await api.post(
                '/users/technicians/',
                formData
            );

            setSuccessMessage(
                response.data.message ||
                'Technician account created successfully.'
            );

            setShowCreateModal(false);
            setFormData(EMPTY_FORM);
            setFormErrors({});
            setLoading(true);
            setRefreshCount((count) => count + 1);
        } catch (err) {
            const data = err.response?.data;

            if (data && typeof data === 'object' && !data.detail && !data.error) {
                setFormErrors(data);
            } else {
                setFormError(getErrorMessage(err));
            }
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <section className="admin-technician-management" id="technician-management">
            <div className="admin-technician-header">
                <div>
                    <h2>Technician Management</h2>
                    <p>
                        Manage technician accounts and monitor their workload.
                    </p>
                </div>

                <div className="admin-technician-header-actions">
                    <button
                        type="button"
                        className="admin-tech-refresh-btn"
                        onClick={handleRefresh}
                        disabled={loading}
                        title="Refresh technicians"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        className="admin-tech-create-btn"
                        onClick={() => {
                            setSuccessMessage('');
                            setShowCreateModal(true);
                        }}
                    >
                        <Plus size={17} />
                        Add Technician
                    </button>
                </div>
            </div>

            {successMessage && (
                <div className="admin-tech-success">
                    {successMessage}
                </div>
            )}

            {error && (
                <div className="admin-tech-error">
                    {error}
                    <button
                        type="button"
                        onClick={handleRefresh}
                    >
                        Retry
                    </button>
                </div>
            )}

            <div className="admin-tech-count">
                <Users size={18} />
                <span>
                    Total Technicians: <strong>{technicians.length}</strong>
                </span>
            </div>

            {loading ? (
                <div className="admin-tech-loading">
                    <Loader2 size={22} className="admin-tech-spinner" />
                    <span>Loading technicians...</span>
                </div>
            ) : !error && technicians.length === 0 ? (
                <div className="admin-tech-empty">
                    <Users size={30} />
                    <h3>No technicians found</h3>
                    <p>Create a technician account to get started.</p>
                </div>
            ) : (
                <div className="admin-tech-table-wrapper">
                    <table className="admin-tech-table">
                        <thead>
                            <tr>
                                <th>Technician</th>
                                <th>Email</th>
                                <th>Department</th>
                                <th>Total Issues</th>
                                <th>Assigned</th>
                                <th>In Progress</th>
                                <th>Resolved</th>
                            </tr>
                        </thead>

                        <tbody>
                            {technicians.map((technician) => (
                                <tr key={technician.id}>
                                    <td>
                                        <div className="admin-tech-user">
                                            <div className="admin-tech-avatar">
                                                {technician.username
                                                    ?.charAt(0)
                                                    .toUpperCase()}
                                            </div>
                                            <div>
                                                <strong>
                                                    {technician.username}
                                                </strong>
                                                <span>
                                                    ID: {technician.id}
                                                </span>
                                            </div>
                                        </div>
                                    </td>

                                    <td>{technician.email || '—'}</td>
                                    <td>{technician.department || '—'}</td>
                                    <td>{technician.total_issues ?? 0}</td>
                                    <td>{technician.currently_assigned_issues ?? 0}</td>
                                    <td>{technician.in_progress_issues ?? 0}</td>
                                    <td>{technician.resolved_issues ?? 0}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {showCreateModal && (
                <div
                    className="admin-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeCreateModal();
                        }
                    }}
                >
                    <div
                        className="admin-modal admin-tech-create-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-tech-modal-title"
                    >
                        <div className="admin-modal-header">
                            <h3 id="admin-tech-modal-title">
                                Create Technician Account
                            </h3>

                            <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={closeCreateModal}
                                disabled={isCreating}
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {formError && (
                            <div className="admin-tech-error">
                                {formError}
                            </div>
                        )}

                        <form
                            className="admin-tech-form"
                            onSubmit={handleCreateTechnician}
                        >
                            <div className="admin-tech-form-grid">
                                <div className="admin-tech-field">
                                    <label htmlFor="tech-username">
                                        Username *
                                    </label>
                                    <input
                                        id="tech-username"
                                        name="username"
                                        value={formData.username}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    {getFieldError('username') && (
                                        <small>{getFieldError('username')}</small>
                                    )}
                                </div>

                                <div className="admin-tech-field">
                                    <label htmlFor="tech-email">
                                        Email *
                                    </label>
                                    <input
                                        id="tech-email"
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    {getFieldError('email') && (
                                        <small>{getFieldError('email')}</small>
                                    )}
                                </div>

                                <div className="admin-tech-field">
                                    <label htmlFor="tech-password">
                                        Password *
                                    </label>
                                    <input
                                        id="tech-password"
                                        type="password"
                                        name="password"
                                        value={formData.password}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    {getFieldError('password') && (
                                        <small>{getFieldError('password')}</small>
                                    )}
                                </div>

                                <div className="admin-tech-field">
                                    <label htmlFor="tech-confirm-password">
                                        Confirm Password *
                                    </label>
                                    <input
                                        id="tech-confirm-password"
                                        type="password"
                                        name="confirm_password"
                                        value={formData.confirm_password}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    {getFieldError('confirm_password') && (
                                        <small>{getFieldError('confirm_password')}</small>
                                    )}
                                </div>

                                <div className="admin-tech-field">
                                    <label htmlFor="tech-phone">
                                        Phone
                                    </label>
                                    <input
                                        id="tech-phone"
                                        type="tel"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleInputChange}
                                    />
                                    {getFieldError('phone') && (
                                        <small>{getFieldError('phone')}</small>
                                    )}
                                </div>

                                <div className="admin-tech-field">
                                    <label htmlFor="tech-department">
                                        Department
                                    </label>
                                    <input
                                        id="tech-department"
                                        name="department"
                                        value={formData.department}
                                        onChange={handleInputChange}
                                    />
                                    {getFieldError('department') && (
                                        <small>{getFieldError('department')}</small>
                                    )}
                                </div>
                            </div>

                            <div className="admin-tech-form-actions">
                                <button
                                    type="button"
                                    className="admin-tech-cancel-btn"
                                    onClick={closeCreateModal}
                                    disabled={isCreating}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="admin-tech-create-btn"
                                    disabled={isCreating}
                                >
                                    {isCreating ? (
                                        <>
                                            <Loader2
                                                size={16}
                                                className="admin-tech-spinner"
                                            />
                                            Creating...
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={16} />
                                            Create Technician
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}

export default AdminTechnicianManagement;
