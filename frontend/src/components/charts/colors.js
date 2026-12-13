/**
 * Shared chart colour palette.
 * Uses CSS variables where the token exists so charts follow the active theme,
 * plus a few fixed hues for categorical series.
 */
export const CHART_COLORS = [
  'var(--color-primary)',
  'var(--color-success)',
  'var(--color-warning)',
  'var(--color-info)',
  'var(--color-danger)',
  '#8A5A7A',
  '#5A6B7A',
];

export const COLOR_INCOME = 'var(--color-success)';
export const COLOR_EXPENSE = 'var(--color-warning)';
export const COLOR_FORECAST = 'var(--color-primary)';
