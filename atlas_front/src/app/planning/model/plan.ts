export interface PlanTask {
  taskId: number;
  label: string;
  hours: number;
}

export interface PlanCell {
  /** yyyy-MM-dd del lunes, LATER o NO_DATE */
  key: string;
  assigned: number;
  capacity: number;
  occupancy: number | null;
  tasks: PlanTask[];
}

export interface PlanRow {
  /** null = sin asignar */
  personId: number | null;
  name: string;
  cells: PlanCell[];
}

export interface Plan {
  weeks: string[];
  rows: PlanRow[];
  unestimated: number;
  overloaded: string[];
}
