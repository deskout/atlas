import { addDaysIso, isoDate } from './dates';

/** "30/11/2026" */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "5 dic" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' })
    .format(new Date(y, m - 1, d))
    .replace('.', '');
}

/** "1,5 h" */
export function fmtHours(h: number | null | undefined): string {
  if (h === null || h === undefined) {
    return '';
  }
  return `${new Intl.NumberFormat('es', { maximumFractionDigits: 2 }).format(h)} h`;
}

export function fmtNumber(n: number, decimals = 1): string {
  return new Intl.NumberFormat('es', { maximumFractionDigits: decimals }).format(n);
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Lunes de la semana de una fecha */
export function mondayOf(iso: string): string {
  const date = parseIso(iso);
  const offset = (date.getDay() + 6) % 7;
  return addDaysIso(iso, -offset);
}

/** Número de semana ISO */
export function isoWeek(iso: string): number {
  const date = parseIso(iso);
  const target = new Date(date.valueOf());
  const dayNr = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target.valueOf() - firstThursday.valueOf();
  return 1 + Math.round((diff / 86_400_000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

export function isWeekend(iso: string): boolean {
  const day = parseIso(iso).getDay();
  return day === 0 || day === 6;
}

/** Primer y último día del mes (yyyy-MM-dd) */
export function monthRange(year: number, month: number): [string, string] {
  return [isoDate(new Date(year, month, 1)), isoDate(new Date(year, month + 1, 0))];
}

export const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const WEEKDAY_INITIALS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/** Color de carga/ocupación: holgado, bien, justo, sobrecarga */
export function loadColor(pct: number | null): string | null {
  if (pct === null || pct === 0) {
    return null;
  }
  if (pct > 120) {
    return 'var(--color-danger)';
  }
  if (pct > 100) {
    return 'var(--color-warning)';
  }
  if (pct >= 70) {
    return 'var(--color-success)';
  }
  return 'var(--section-personas)';
}

/** Une las partes no vacías: join(['Backend', null, 'Senior']) -> "Backend · Senior" */
export function join(parts: (string | null | undefined)[], separator = ' · '): string {
  return parts.filter((p) => !!p).join(separator);
}
