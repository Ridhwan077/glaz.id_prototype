export default function StatusBadge({ status, size = 'sm' }) {
  const configs = {
    PENDING: {
      label: 'Menunggu',
      bg: 'bg-warning/20 text-warning border-warning/45',
      dot: 'bg-warning',
    },
    SCHEDULED: {
      label: 'Terjadwal',
      bg: 'bg-info/20 text-info border-info/45',
      dot: 'bg-info',
    },
    IN_PROGRESS: {
      label: 'Dikerjakan',
      bg: 'bg-primary/18 text-primary border-primary/30',
      dot: 'bg-primary',
    },
    DONE: {
      label: 'Selesai',
      bg: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/45',
      dot: 'bg-emerald-400',
    },
    CANCELLED: {
      label: 'Dibatalkan',
      bg: 'bg-danger/20 text-danger border-danger/45',
      dot: 'bg-danger',
    },
  };

  const config = configs[status] || configs.PENDING;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-label font-medium rounded border ${config.bg} ${sizeClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
