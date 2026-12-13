/**
 * Horizontal ranked bar list (very readable for long category labels).
 * rows: [{ label, value, color?, hint? }]
 */
import { CHART_COLORS } from './colors';

export default function BarList({
  rows = [],
  formatValue = (v) => v,
  showShare = true,
  colorize = true,
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-xs text-text-muted">Belum ada data.</p>;
  }

  const max = Math.max(...rows.map((r) => r.value || 0), 0);
  const total = rows.reduce((sum, r) => sum + (r.value || 0), 0);

  return (
    <div className="space-y-3">
      {rows.map((row, i) => {
        const pct = max > 0 ? ((row.value || 0) / max) * 100 : 0;
        const share = total > 0 ? ((row.value || 0) / total) * 100 : 0;
        const color = row.color || (colorize ? CHART_COLORS[i % CHART_COLORS.length] : 'var(--color-primary)');
        return (
          <div key={`${row.label}-${i}`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-xs font-label text-text-secondary" title={row.label}>
                {row.label}
                {row.hint ? <span className="ml-1 text-text-muted">· {row.hint}</span> : null}
              </span>
              <span className="flex-shrink-0 font-mono text-xs font-semibold text-text-primary">
                {formatValue(row.value)}
                {showShare && (
                  <span className="ml-2 text-[10px] font-normal text-text-muted">{share.toFixed(0)}%</span>
                )}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-sm bg-card-bg-alt">
              <div
                className="h-full rounded-sm transition-[width] duration-500"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
