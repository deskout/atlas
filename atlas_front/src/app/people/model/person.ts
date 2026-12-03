export interface OneOnOneStatus {
  /** yyyy-MM-dd */
  last: string | null;
  nextDue: string;
  /** > 0 días de retraso; <= 0 faltan -n días */
  daysOverdue: number;
  label: string;
  pending: boolean;
}

/** Grupo de personas fuera del equipo (Arquitectura, Clientes…): solo inventario */
export interface PersonGroup {
  id?: number;
  name: string;
  /** Común: el grupo y sus personas son de todos los espacios */
  common: boolean;
  peopleCount?: number;
}

/** Los ids de grupos comunes y del espacio pueden coincidir: "c3" = Común 3, "3" = del espacio */
export function groupKey(g: { id?: number | null; common: boolean }): string {
  return (g.common ? 'c' : '') + g.id;
}

/** Expediente: una letra y 6 números, ni uno más ni uno menos */
export const FILE_NUMBER_PATTERN = /^[A-Za-z][0-9]{6}$/;

export interface Person {
  id?: number;
  name: string;
  /** Expediente (A123456), opcional y único */
  fileNumber: string | null;
  /** null = del equipo; si no, grupo informativo */
  groupId: number | null;
  /** En un grupo Común (todos los espacios). Al guardar: dónde debe quedar */
  common: boolean;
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
  /** 0 = sin seguimiento de 1:1 */
  oneOnOneDays: number;
  active: boolean;
  /** Superior (jefe, responsable): sale en Personas y Ausencias, pero no en el equipo del Panel */
  superior: boolean;
  notes: string;
  // Solo lectura
  groupName?: string | null;
  doingCount?: number;
  openCount?: number;
  lastOneOnOne?: string | null;
  oneOnOne?: OneOnOneStatus;
  vacationUsed?: number;
  /** Solo si está cogiendo días sobrantes del año anterior */
  previousVacationUsed?: number | null;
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
