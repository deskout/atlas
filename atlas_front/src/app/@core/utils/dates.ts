const relative = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const shortDate = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
const shortDateYear = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "hace 5 minutos", "ayer", "12 oct", "3 mar 2025" */
export function relativeDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) {
    return 'ahora mismo';
  }
  if (abs < 3600) {
    return relative.format(Math.round(seconds / 60), 'minute');
  }
  if (abs < 6 * 3600) {
    return relative.format(Math.round(seconds / 3600), 'hour');
  }
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (Math.abs(days) <= 1) {
    return days === 0 ? 'hoy' : relative.format(days, 'day');
  }
  return date.getFullYear() === now.getFullYear()
    ? shortDate.format(date).replace('.', '')
    : shortDateYear.format(date).replace('.', '');
}

/** Días naturales que faltan hasta una fecha yyyy-MM-dd (negativo si ya pasó). */
export function daysUntil(isoDate: string, now = new Date()): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - startOfDay(now)) / 86_400_000);
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Hoy como yyyy-MM-dd (hora local) */
export function todayIso(now = new Date()): string {
  return isoDate(now);
}

export function isoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

/** "Hoy", "Mañana", "Ayer", "vie 16 oct", "3 feb 2027" para una fecha yyyy-MM-dd */
export function dueLabel(iso: string, now = new Date()): string {
  const days = daysUntil(iso, now);
  if (days === 0) {
    return 'Hoy';
  }
  if (days === 1) {
    return 'Mañana';
  }
  if (days === -1) {
    return 'Ayer';
  }
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const options: Intl.DateTimeFormatOptions =
    days > 1 && days < 7
      ? { weekday: 'short', day: 'numeric', month: 'short' }
      : y === now.getFullYear()
        ? { day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat('es', options).format(date).replace(/\./g, '');
}
