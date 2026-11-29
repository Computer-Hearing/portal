export function formatParams(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)} M`
    : `${Math.round(value / 1000)} K`;
}

export function formatAccuracy(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : value.toFixed(3);
}

export function formatHours(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const formatted = value.toLocaleString('ru-RU', {
    maximumFractionDigits: 1,
  });
  return `${formatted} ч`;
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU');
}

export function formatSampleRate(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const khz = value / 1000;
  return `${khz.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} кГц`;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
