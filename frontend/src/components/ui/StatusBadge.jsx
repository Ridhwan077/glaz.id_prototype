export default function StatusBadge({ status, size = 'sm' }) {
  const configs = {
    PENDING: {
      label: 'Menunggu',
      bg: 'bg-warning/10 text-warning border-warning/30',
      dot: 'bg-warning',
    },
    SCHEDULED: {
      label: 'Terjadwal',
      bg: 'bg-info/10 text-info border-info/30',
      dot: 'bg-info',
    },
    IN_PROGRESS: {
      label: 'Dikerjakan',
      bg: 'bg-primary/20 text-success border-success/30',
      dot: 'bg-success animate-ping',
    },
    DONE: {
      label: 'Selesai',
      bg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      dot: 'bg-emerald-400',
    },
    CANCELLED: {
      label: 'Dibatalkan',
      bg: 'bg-danger/10 text-danger border-danger/30',
      dot: 'bg-danger',
    },
  };

  const config = configs[status] || configs.PENDING;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-label font-medium rounded-full border ${config.bg} ${sizeClasses}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {status === 'IN_PROGRESS' && (
          <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${config.dot}`} />
        )}
        <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${status === 'IN_PROGRESS' ? 'bg-success' : config.dot}`} />
      </span>
      {config.label}
    </span>
  );
}

