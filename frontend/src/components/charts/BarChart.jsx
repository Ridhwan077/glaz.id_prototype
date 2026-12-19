/**
 * Grouped vertical bar chart (pure CSS grid, theme-aware).
 * series: [{ key, label, color, values: number[] }]
 * labels: string[] aligned with each value index.
 */
export default function BarChart({
  labels = [],
  series = [],
  height = 200,
  formatValue = (v) => v,
  tickCount = 4,
}) {
  const n = labels.length;
  const allValues = series.flatMap((s) => s.values).filter((v) => Number.isFinite(v) && v >= 0);
  const max = allValues.length ? Math.max(...allValues) : 0;

  if (n === 0 || series.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-text-muted" style={{ height }}>
        Belum ada data untuk ditampilkan.
      </div>
    );
  }

  const ticks = max === 0 ? [0] : Array.from({ length: tickCount + 1 }, (_, i) => (max * i) / tickCount);

  return (
    <div>
      {/* Legend */}
      {series.length > 1 && (
        <div className="flex flex-wrap items-center gap-4 mb-3">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-[11px] font-label text-text-secondary">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      <div className="relative pl-14" style={{ height }}>
        {/* Grid lines + y labels */}
        {ticks.map((t, i) => {
          const bottomPct = (i / tickCount) * 100;
          return (
            <div
              key={i}
              className="absolute left-14 right-0 border-t border-border/70"
              style={{ bottom: `${bottomPct}%` }}
            >
              <span className="absolute -left-14 -top-1.5 w-12 text-right text-[10px] font-mono text-text-muted">
                {formatValue(t)}
              </span>
            </div>
          );
        })}

        {/* Bars */}
        <div
          className="absolute inset-y-0 left-14 right-0 grid items-end"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
        >
          {labels.map((label, i) => (
            <div key={i} className="flex h-full items-end justify-center gap-1 px-0.5">
              {series.map((s) => {
                const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                const pct = max > 0 ? (v / max) * 100 : 0;
                return (
                  <div
                    key={s.key}
                    title={`${label} • ${s.label}: ${formatValue(v)}`}
                    className="w-full max-w-[20px] rounded-t-sm transition-[height] duration-500"
                    style={{ height: `${pct}%`, minHeight: v > 0 ? 2 : 0, backgroundColor: s.color }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* X labels */}
      <div
        className="mt-2 grid pl-14"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {labels.map((label, i) => {
          const step = n > 12 ? Math.ceil(n / 12) : 1;
          return (
            <span
              key={i}
              className="truncate px-0.5 text-center text-[10px] font-label text-text-muted"
            >
              {i % step === 0 ? label : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}
