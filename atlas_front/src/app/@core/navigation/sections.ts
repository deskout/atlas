import { IconName } from '../components/icon/icons';

export interface Section {
  path: string;
  label: string;
  icon: IconName;
  /** Variable CSS con el color de identidad de la sección */
  color: string;
  /** Otras rutas que marcan esta sección como activa (sub-pestañas) */
  also?: string[];
}

/** El equipo: personas, ausencias, conocimiento… */
export const TEAM_SECTIONS: Section[] = [
  { path: '/panel', label: 'Panel', icon: 'dashboard', color: 'var(--section-panel)' },
  { path: '/personas', label: 'Personas', icon: 'users', color: 'var(--section-personas)' },
  { path: '/1a1', label: '1:1', icon: 'message', color: 'var(--section-oneonones)' },
  {
    path: '/ausencias',
    label: 'Ausencias',
    icon: 'umbrella',
    color: 'var(--section-ausencias)',
    also: ['/festivos'],
  },
  {
    path: '/conocimiento',
    label: 'Conocimiento',
    icon: 'bulb',
    color: 'var(--section-conocimiento)',
    also: ['/formacion'],
  },
];

/** Su trabajo: proyectos, aplicaciones, tareas y planificación */
export const WORK_SECTIONS: Section[] = [
  { path: '/proyectos', label: 'Proyectos', icon: 'folder', color: 'var(--section-proyectos)' },
  {
    path: '/aplicaciones',
    label: 'Aplicaciones',
    icon: 'monitor',
    color: 'var(--section-aplicaciones)',
  },
  { path: '/tareas', label: 'Tareas', icon: 'kanban', color: 'var(--section-tareas)' },
  {
    path: '/planificacion',
    label: 'Planificación',
    icon: 'gauge',
    color: 'var(--section-planificacion)',
  },
];

/** El cerebro: conocimiento común y de cada proyecto en Markdown, y las herramientas */
export const BRAIN_SECTIONS: Section[] = [
  { path: '/cerebro', label: 'Notas', icon: 'brain', color: 'var(--section-cerebro)' },
  {
    path: '/herramientas',
    label: 'Herramientas',
    icon: 'wrench',
    color: 'var(--section-herramientas)',
  },
];
