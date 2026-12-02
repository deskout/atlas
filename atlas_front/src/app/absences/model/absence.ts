export type AbsenceKind = 'VACATION' | 'SICK_LEAVE' | 'PERSONAL' | 'TRAINING' | 'OTHER';
export type AbsenceStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED';
export type HolidayScope = 'NATIONAL' | 'REGIONAL' | 'LOCAL';

export interface Absence {
  id?: number;
  personId: number;
  kind: AbsenceKind;
  status: AbsenceStatus;
  startDate: string;
  endDate: string;
  /** Año al que se imputan unas vacaciones (el de inicio o, si son días sobrantes, el anterior) */
  vacationYear?: number | null;
  notes: string;
  personName?: string;
  workingDays?: number;
}

export interface Holiday {
  id?: number;
  day: string;
  name: string;
  scope: HolidayScope;
  area: string | null;
  affects?: string[];
  wholeTeam?: boolean;
}

/** Fila del calendario: una persona con sus festivos (fecha -> nombre) y ausencias */
export interface Availability {
  personId: number;
  name: string;
  holidays: Record<string, string>;
  absences: Absence[];
}

/** Vacaciones de días sobrantes de otro año: devuelve ese año, o null si son del año en que caen */
export function carryOverYear(a: Absence): number | null {
  return a.kind === 'VACATION' && a.vacationYear && a.vacationYear !== Number(a.startDate.slice(0, 4))
    ? a.vacationYear
    : null;
}

export const KIND_LABELS: Record<AbsenceKind, string> = {
  VACATION: 'Vacaciones',
  SICK_LEAVE: 'Baja médica',
  PERSONAL: 'Permiso',
  TRAINING: 'Formación',
  OTHER: 'Otro',
};

export const KIND_COLORS: Record<AbsenceKind, string> = {
  VACATION: '#34d399',
  SICK_LEAVE: '#f87171',
  PERSONAL: '#fb923c',
  TRAINING: '#60a5fa',
  OTHER: '#c084fc',
};

export const ABSENCE_STATUS_LABELS: Record<AbsenceStatus, string> = {
  REQUESTED: 'Solicitada',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
};

export const SCOPE_LABELS: Record<HolidayScope, string> = {
  NATIONAL: 'Nacional',
  REGIONAL: 'Autonómico',
  LOCAL: 'Local',
};
