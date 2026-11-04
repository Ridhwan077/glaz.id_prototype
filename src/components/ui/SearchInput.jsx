import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X } from 'lucide-react';

export default function SearchInput({
  value: controlledValue,
  onChange,
  placeholder = 'Cari...',
  debounceMs = 300,
  className = '',
  ...props
}) {
  const [internalValue, setInternalValue] = useState(controlledValue || '');
  const debounceRef = useRef(null);
  const isControlled = controlledValue !== undefined;
  const displayValue = isControlled ? controlledValue : internalValue;

  // Sync internal value if controlled
  useEffect(() => {
    if (isControlled) {
      setInternalValue(controlledValue);
    }
  }, [controlledValue, isControlled]);

  const handleChange = useCallback(
    (e) => {
      const val = e.target.value;
      setInternalValue(val);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        onChange?.(val);
      }, debounceMs);
    },
    [onChange, debounceMs]
  );

  const handleClear = useCallback(() => {
    setInternalValue('');
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    onChange?.('');
  }, [onChange]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
        <Search className="w-4 h-4 text-text-muted" />
      </div>
      <input
        type="text"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        className="
          w-full pl-10 pr-9 py-2 text-sm
          bg-input-bg border border-input-border rounded-lg
          text-text-primary placeholder-text-muted
          transition-colors duration-200
          focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary
        "
        {...props}
      />
      {displayValue && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-text-muted hover:text-text-primary cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
