export type ReminderRepeat = 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY' | 'MONTHLY';

export interface Reminder {
  id?: number;
  text: string;
  /** Hora local sin zona: yyyy-MM-ddTHH:mm[:ss] */
  remindAt: string;
  repeatMode: ReminderRepeat;
  /** Enlace opcional: como mucho uno */
  taskId?: number | null;
  personId?: number | null;
  oneOnOneId?: number | null;
  done?: boolean;
  /** Solo lectura */
  notifiedAt?: string | null;
  linkLabel?: string | null;
  oneOnOnePersonId?: number | null;
}

export const REPEAT_OPTIONS: { value: ReminderRepeat; label: string }[] = [
  { value: 'NONE', label: 'Una vez' },
  { value: 'DAILY', label: 'Cada día' },
  { value: 'WEEKDAYS', label: 'Laborables' },
  { value: 'WEEKLY', label: 'Cada semana' },
  { value: 'MONTHLY', label: 'Cada mes' },
];

export const REPEAT_LABELS = Object.fromEntries(REPEAT_OPTIONS.map((o) => [o.value, o.label])) as Record<
  ReminderRepeat,
  string
>;

/** Una fecha como hora local sin zona (yyyy-MM-ddTHH:mm:ss), que es lo que guarda el back */
export function localIso(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}` +
    `T${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
  );
}

/** Dentro de `minutes` minutos, redondeado al cuarto de hora */
export function inMinutes(minutes: number, now = new Date()): Date {
  const d = new Date(now.getTime() + minutes * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
  return d;
}

/** Un día a las 9:00: 1 = mañana; 'monday' = el próximo lunes */
export function at9(day: 1 | 'monday', now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  if (day === 1) {
    d.setDate(d.getDate() + 1);
  } else {
    d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  }
  return d;
}

const time = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' });
const withYear = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** "hoy 15:00", "mañana 9:00", "ayer 18:30", "lun 21 dic 9:00", "3 feb 2027 9:00" */
export function whenLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(date) - start(now)) / 86_400_000);
  const day =
    days === 0
      ? 'hoy'
      : days === 1
        ? 'mañana'
        : days === -1
          ? 'ayer'
          : date.getFullYear() === now.getFullYear()
            ? weekday.format(date)
            : withYear.format(date);
  return `${day.replaceAll('.', '')} ${time.format(date)}`;
}

/** A dónde lleva el enlace del recordatorio (null si no enlaza nada) */
export function reminderLink(r: Reminder): { path: string; queryParams: Record<string, number> } | null {
  if (r.taskId) {
    return { path: '/tareas', queryParams: { tarea: r.taskId } };
  }
  if (r.oneOnOneId && r.oneOnOnePersonId) {
    return { path: '/1a1', queryParams: { persona: r.oneOnOnePersonId, uno: r.oneOnOneId } };
  }
  if (r.personId) {
    return { path: '/personas', queryParams: { persona: r.personId } };
  }
  return null;
}
