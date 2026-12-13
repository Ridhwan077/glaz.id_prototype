const variantStyles = {
  pending: 'bg-warning/24 text-warning border-warning/45',
  scheduled: 'bg-info/24 text-info border-info/45',
  'in-progress': 'bg-primary-light/28 text-success border-success/45',
  done: 'bg-success/24 text-success border-success/45',
  cancelled: 'bg-danger/24 text-danger border-danger/45',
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
      {pulse && <span className="h-2 w-2 rounded-full bg-current" />}
      {children}
    </span>
  );
}
