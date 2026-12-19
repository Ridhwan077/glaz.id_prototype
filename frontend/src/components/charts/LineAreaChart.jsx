/**
 * Multi-series line / area chart with optional confidence band and dashed forecast tail.
 * Built as a scalable inline SVG (no chart library).
 *
 * Props:
 *  - labels: string[]                         x-axis categories
 *  - series: [{ key, label, color, values: number[], area?, dashedFrom? }]
 *  - band: { lower: number[], upper: number[], color? } | null
 *  - formatValue: (v) => string
 */
import { useId } from 'react';

export default function LineAreaChart({
  labels = [],
  series = [],
  band = null,
  height = 260,
  formatValue = (v) => v,
}) {
  const reactGradId = useId();
  const W = 720;
  const H = height;
  const pad = { left: 68, right: 22, top: 22, bottom: 36 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const n = labels.length;

  const finiteVals = [
    ...series.flatMap((s) => s.values),
    ...(band ? [...(band.lower || []), ...(band.upper || [])] : []),
  ].filter((v) => Number.isFinite(v));

  let vMax = finiteVals.length ? Math.max(...finiteVals, 0) : 1;
  let vMin = finiteVals.length ? Math.min(...finiteVals, 0) : 0;
  if (vMax === vMin) vMax = vMin + 1;
  const headroom = (vMax - vMin) * 0.1;
  vMax += headroom;

  const xAt = (i) => (n <= 1 ? pad.left + plotW / 2 : pad.left + (i / (n - 1)) * plotW);
  const yAt = (v) => pad.top + (1 - (v - vMin) / (vMax - vMin)) * plotH;

  const ticks = Array.from({ length: 5 }, (_, i) => vMin + ((vMax - vMin) * i) / 4);

  const pathFrom = (values, startIndex) =>
    values
      .map((v, j) => {
        const i = startIndex + j;
        return `${j === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`;
      })
      .join(' ');

  const areaPath = (values) => {
    if (values.length === 0) return '';
    const base = yAt(vMin);
    return `${pathFrom(values, 0)} L ${xAt(values.length - 1).toFixed(1)} ${base.toFixed(1)} L ${xAt(0).toFixed(1)} ${base.toFixed(1)} Z`;
  };

  if (n === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-text-muted" style={{ height }}>
        Belum ada data untuk ditampilkan.
      </div>
    );
  }

  const labelStep = n > 9 ? Math.ceil(n / 9) : 1;
  const gradId = `linearea-${reactGradId.replace(/:/g, '')}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={series[0]?.color || 'var(--color-primary)'} stopOpacity="0.22" />
          <stop offset="100%" stopColor={series[0]?.color || 'var(--color-primary)'} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Grid + y labels */}
      {ticks.map((t, i) => (
        <g key={i}>
          <line
            x1={pad.left}
            x2={W - pad.right}
            y1={yAt(t)}
            y2={yAt(t)}
            className="stroke-border"
            strokeWidth="1"
            strokeDasharray={i === 0 ? '0' : '3 4'}
          />
          <text
            x={pad.left - 10}
            y={yAt(t) + 3}
            textAnchor="end"
            className="fill-text-muted"
            style={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
          >
            {formatValue(t)}
          </text>
        </g>
      ))}

      {/* Area fill for first series */}
      {series[0]?.area && <path d={areaPath(series[0].values)} fill={`url(#${gradId})`} stroke="none" />}

      {/* Band drawn behind lines */}
      {band && band.upper?.length > 1 && (
        <path
          d={
            band.upper.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ') +
            ' ' +
            band.lower
              .map((v, i) => ({ v, i }))
              .reverse()
              .map(({ v, i }) => `L ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
              .join(' ') +
            ' Z'
          }
          fill={band.color || 'var(--color-primary)'}
          opacity="0.12"
          stroke="none"
        />
      )}

      {/* Lines (solid + dashed forecast tail) */}
      {series.map((s) => {
        const dashedFrom = s.dashedFrom;
        if (dashedFrom == null || dashedFrom <= 0) {
          return (
            <path
              key={s.key}
              d={pathFrom(s.values, 0)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        }
        return (
          <g key={s.key}>
            <path
              d={pathFrom(s.values.slice(0, dashedFrom + 1), 0)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={pathFrom(s.values.slice(dashedFrom), dashedFrom)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Points */}
      {series.map((s) => {
        const hi = s.highlightIndex ?? s.dashedFrom;
        return s.values.map((v, i) =>
          Number.isFinite(v) ? (
            <circle
              key={`${s.key}-${i}`}
              cx={xAt(i)}
              cy={yAt(v)}
              r={i === hi ? 3.5 : 2.5}
              fill={i === hi ? 'var(--color-card-bg)' : s.color}
              stroke={s.color}
              strokeWidth={i === hi ? 2 : 0}
            />
          ) : null
        );
      })}

      {/* X labels */}
      {labels.map((label, i) =>
        i % labelStep === 0 ? (
          <text
            key={i}
            x={xAt(i)}
            y={H - 12}
            textAnchor="middle"
            className="fill-text-muted"
            style={{ fontSize: 10, fontFamily: 'var(--font-label)' }}
          >
            {label}
          </text>
        ) : null
      )}
    </svg>
  );
}
