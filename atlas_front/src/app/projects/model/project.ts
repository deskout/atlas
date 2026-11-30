export type ProjectStatus = 'ACTIVE' | 'PAUSED' | 'CLOSED';

export interface Project {
  id?: number;
  code: string;
  name: string;
  description: string;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  openTasks?: number;
  doneTasks?: number;
  estimateHours?: number;
}

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: 'Activo',
  PAUSED: 'En pausa',
  CLOSED: 'Cerrado',
};
