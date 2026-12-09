import { forwardRef } from 'react';

const Input = forwardRef(function Input(
  {
    label,
    error,
    helperText,
    prefixIcon: PrefixIcon,
    suffixIcon: SuffixIcon,
    className = '',
    id,
    required,
    ...props
  },
  ref
) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-label font-medium text-text-secondary"
        >
          {label}
          {required && <span className="text-danger ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        {PrefixIcon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <PrefixIcon className="w-4 h-4 text-text-muted" />
          </div>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`
            w-full px-3 py-2 text-sm
            bg-input-bg border rounded-lg
            text-text-primary placeholder-text-muted
            transition-colors duration-200
            focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary
            disabled:opacity-50 disabled:cursor-not-allowed
            ${PrefixIcon ? 'pl-10' : ''}
            ${SuffixIcon ? 'pr-10' : ''}
            ${error ? 'border-danger focus:ring-danger' : 'border-input-border'}
          `}
          {...props}
        />
        {SuffixIcon && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <SuffixIcon className="w-4 h-4 text-text-muted" />
          </div>
        )}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
      {helperText && !error && (
        <p className="text-xs text-text-muted">{helperText}</p>
      )}
    </div>
  );
});

export default Input;
