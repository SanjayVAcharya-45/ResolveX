import { useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

function FormInput({
  id,
  label,
  name,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon: Icon,
  error,
  required = false,
  optional = false,
  disabled = false,
  autoComplete,
  maxLength,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && showPassword ? 'text' : type;
  const errorList = Array.isArray(error) ? error.filter(Boolean) : error ? [error] : [];
  const hasError = errorList.length > 0;

  return (
    <div className="form-group">
      <label htmlFor={id} className="form-label">
        <span>{label}</span>
        {optional && <span className="form-optional">Optional</span>}
      </label>

      <div className="input-wrapper">
        {Icon && (
          <span className="input-icon" aria-hidden="true">
            <Icon size={17} />
          </span>
        )}

        <input
          id={id}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${id}-error` : undefined}
          className={`form-input${isPassword ? ' form-input--with-toggle' : ''}${
            hasError ? ' form-input--error' : ''
          }`}
        />

        {isPassword && (
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>

      {hasError && (
        <div id={`${id}-error`} className="field-error-list" role="alert">
          {errorList.map((message, index) => (
            <span key={`${id}-error-${index}`} className="field-error">
              <AlertCircle size={14} aria-hidden="true" />
              <span>{message}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default FormInput;
