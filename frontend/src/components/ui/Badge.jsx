const variantStyles = {
  pending: 'bg-warning/15 text-warning border-warning/30',
  scheduled: 'bg-info/15 text-info border-info/30',
  'in-progress': 'bg-primary-light/20 text-success border-success/30',
  done: 'bg-success/15 text-success border-success/30',
  cancelled: 'bg-danger/15 text-danger border-danger/30',
  default: 'bg-card-bg text-text-secondary border-border',
};

export default function Badge({
  children,
  variant = 'default',
  pulse = false,
  className = '',
}) {
  return (
    <span
      className={`
        inline-flex items-center gap-1.5 px-2.5 py-0.5
        text-xs font-label font-medium
        rounded-full border
        ${variantStyles[variant] || variantStyles.default}
        ${className}
      `}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}
