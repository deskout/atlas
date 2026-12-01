export type TaskStatus = 'BACKLOG' | 'BLOCKED' | 'DOING' | 'REVIEW' | 'DONE';

export interface Task {
  id?: number;
  projectId: number;
  assigneeId: number | null;
  title: string;
  description: string;
  status: TaskStatus;
  /** 1 Baja … 4 Crítica */
  priority: number;
  estimateHours: number | null;
  /** Inicio previsto (planificación) */
  startDate: string | null;
  dueDate: string | null;
  projectCode?: string;
  projectName?: string;
  assigneeName?: string | null;
  completedAt?: string | null;
  checklistTotal?: number;
  checklistDone?: number;
  notesCount?: number;
}

export interface ChecklistItem {
  id?: number;
  text: string;
  done: boolean;
}

export interface TaskNote {
  id?: number;
  body: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskFilter {
  projectId?: number | null;
  assigneeId?: number | null;
  unassigned?: boolean;
  q?: string;
  hideOldDone?: boolean;
  onlyOpen?: boolean;
}

/** Columnas del tablero, en orden */
export const TASK_STATUSES: TaskStatus[] = ['BACKLOG', 'BLOCKED', 'DOING', 'REVIEW', 'DONE'];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  BLOCKED: 'Bloqueado',
  DOING: 'En curso',
  REVIEW: 'En revisión',
  DONE: 'Hecho',
};

export const PRIORITY_LABELS: Record<number, string> = {
  1: 'Baja',
  2: 'Media',
  3: 'Alta',
  4: 'Crítica',
};

export const PRIORITY_COLORS: Record<number, string> = {
  1: '#64677d',
  2: '#9a9cb0',
  3: '#fb923c',
  4: '#f87171',
};

/** "API-12" */
export function taskKey(task: Task): string {
  return `${task.projectCode}-${task.id}`;
}
