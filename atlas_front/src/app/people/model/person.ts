export interface OneOnOneStatus {
  /** yyyy-MM-dd */
  last: string | null;
  nextDue: string;
  /** > 0 días de retraso; <= 0 faltan -n días */
  daysOverdue: number;
  label: string;
  pending: boolean;
}

export interface Person {
  id?: number;
  name: string;
  email: string | null;
  role: string | null;
  seniority: string | null;
  startDate: string | null;
  weeklyHours: number;
  vacationDays: number;
  /** Comunidad autónoma (festivos autonómicos) */
  region: string | null;
  /** Municipio (festivos locales) */
  city: string | null;
  oneOnOneDays: number;
  active: boolean;
  /** Superior (jefe, responsable): sale en Personas y Ausencias, pero no en el equipo del Panel */
  superior: boolean;
  notes: string;
  // Solo lectura
  doingCount?: number;
  openCount?: number;
  lastOneOnOne?: string | null;
  oneOnOne?: OneOnOneStatus;
  vacationUsed?: number;
  todayStatus?: string;
  availableToday?: boolean;
}

export const SENIORITIES = ['Junior', 'Mid', 'Senior', 'Lead'];

export const REGIONS = [
  'Andalucía',
  'Aragón',
  'Asturias',
  'Baleares',
  'Canarias',
  'Cantabria',
  'Castilla y León',
  'Castilla-La Mancha',
  'Cataluña',
  'Comunidad Valenciana',
  'Extremadura',
  'Galicia',
  'La Rioja',
  'Madrid',
  'Murcia',
  'Navarra',
  'País Vasco',
  'Ceuta',
  'Melilla',
];
