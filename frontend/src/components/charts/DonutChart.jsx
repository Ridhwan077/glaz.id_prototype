/**
 * Donut composition chart with centre label and legend.
 * data: [{ label, value, color? }]
 */
import { CHART_COLORS } from './colors';

export default function DonutChart({
  data = [],
  size = 180,
  thickness = 4.6,
  formatValue = (v) => v,
  centerLabel = 'Total',
}) {
  const rows = data.filter((d) => (d.value || 0) > 0);
  const total = rows.reduce((sum, d) => sum + d.value, 0);

  if (total <= 0) {
    return <p className="py-6 text-center text-xs text-text-muted">Belum ada data.</p>;
  }

  const r = 15.9155;
  const segments = rows.reduce((acc, d) => {
    const pct = (d.value / total) * 100;
    const prevEnd = acc.length ? acc[acc.length - 1].end : 0;
    acc.push({ d, pct, offset: 100 - prevEnd, end: prevEnd + pct });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90">
          <circle cx="21" cy="21" r={r} fill="none" stroke="var(--color-card-bg-alt)" strokeWidth={thickness} />
          {segments.map(({ d, pct, offset }, i) => {
            const dash = `${pct} ${100 - pct}`;
            return (
              <circle
                key={`${d.label}-${i}`}
                cx="21"
                cy="21"
                r={r}
                fill="none"
                stroke={d.color || CHART_COLORS[i % CHART_COLORS.length]}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeDashoffset={offset}
                pathLength={100}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-label uppercase tracking-wide text-text-muted">{centerLabel}</span>
          <span className="mt-0.5 font-heading text-lg font-semibold text-text-primary">
            {formatValue(total)}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {rows.map((d, i) => {
          const pct = (d.value / total) * 100;
          return (
            <div key={`${d.label}-${i}`} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 flex-shrink-0 rounded-sm"
                  style={{ backgroundColor: d.color || CHART_COLORS[i % CHART_COLORS.length] }}
                />
                <span className="truncate font-label text-text-secondary" title={d.label}>
                  {d.label}
                </span>
              </span>
              <span className="flex-shrink-0 font-mono text-text-primary">
                {pct.toFixed(0)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
