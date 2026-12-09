export default function Card({
  children,
  header,
  footer,
  hover = false,
  border = true,
  className = '',
  ...props
}) {
  return (
    <div
      className={`
        bg-card-bg rounded-lg
        ${border ? 'border border-border' : ''}
        ${hover ? 'hover:border-border-light transition-colors duration-200' : ''}
        ${className}
      `}
      {...props}
    >
      {header && (
        <div className="px-5 py-4 border-b border-border">
          {typeof header === 'string' ? (
            <h3 className="text-base font-heading font-semibold text-text-primary">
              {header}
            </h3>
          ) : (
            header
          )}
        </div>
      )}
      <div className="px-5 py-4">{children}</div>
      {footer && (
        <div className="px-5 py-3 border-t border-border bg-card-bg-alt rounded-b-lg">
          {footer}
        </div>
      )}
    </div>
  );
}
