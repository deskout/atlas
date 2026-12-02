import { Routes } from '@angular/router';
import { ShellComponent } from './@core/layout/shell/shell.component';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      {
        path: 'panel',
        title: 'Atlas',
        loadComponent: () =>
          import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'personas',
        title: 'Personas · Atlas',
        loadComponent: () =>
          import('./people/components/people-page/people-page.component').then(
            (m) => m.PeoplePageComponent,
          ),
      },
      {
        path: '1a1',
        title: '1:1 · Atlas',
        loadComponent: () =>
          import('./one-on-ones/components/one-on-ones-page/one-on-ones-page.component').then(
            (m) => m.OneOnOnesPageComponent,
          ),
      },
      {
        path: 'ausencias',
        title: 'Ausencias · Atlas',
        loadComponent: () =>
          import('./absences/components/absences-page/absences-page.component').then(
            (m) => m.AbsencesPageComponent,
          ),
      },
      {
        path: 'festivos',
        title: 'Festivos · Atlas',
        loadComponent: () =>
          import('./absences/components/holidays-page/holidays-page.component').then(
            (m) => m.HolidaysPageComponent,
          ),
      },
      {
        path: 'conocimiento',
        title: 'Conocimiento · Atlas',
        loadComponent: () =>
          import('./knowledge/components/skills-matrix/skills-matrix.component').then(
            (m) => m.SkillsMatrixComponent,
          ),
      },
      {
        path: 'formacion',
        title: 'Formación · Atlas',
        loadComponent: () =>
          import('./knowledge/components/training-page/training-page.component').then(
            (m) => m.TrainingPageComponent,
          ),
      },
      {
        path: 'proyectos',
        title: 'Proyectos · Atlas',
        loadComponent: () =>
          import('./projects/components/projects-page/projects-page.component').then(
            (m) => m.ProjectsPageComponent,
          ),
      },
      {
        path: 'aplicaciones',
        title: 'Aplicaciones · Atlas',
        loadComponent: () =>
          import('./applications/components/applications-page/applications-page.component').then(
            (m) => m.ApplicationsPageComponent,
          ),
      },
      {
        path: 'aplicaciones/nueva',
        title: 'Nueva aplicación · Atlas',
        loadComponent: () =>
          import('./applications/components/application-form/application-form.component').then(
            (m) => m.ApplicationFormComponent,
          ),
      },
      {
        path: 'aplicaciones/:id',
        title: 'Aplicación · Atlas',
        loadComponent: () =>
          import('./applications/components/application-detail/application-detail.component').then(
            (m) => m.ApplicationDetailComponent,
          ),
      },
      {
        path: 'aplicaciones/:id/editar',
        title: 'Editar aplicación · Atlas',
        loadComponent: () =>
          import('./applications/components/application-form/application-form.component').then(
            (m) => m.ApplicationFormComponent,
          ),
      },
      {
        path: 'tareas',
        title: 'Tareas · Atlas',
        loadComponent: () =>
          import('./tasks/components/tasks-board/tasks-board.component').then(
            (m) => m.TasksBoardComponent,
          ),
      },
      {
        path: 'planificacion',
        title: 'Planificación · Atlas',
        loadComponent: () =>
          import('./planning/components/planning-page/planning-page.component').then(
            (m) => m.PlanningPageComponent,
          ),
      },
      {
        path: 'cerebro',
        title: 'Cerebro · Atlas',
        loadComponent: () =>
          import('./brain/components/brain-page/brain-page.component').then(
            (m) => m.BrainPageComponent,
          ),
      },
      {
        path: 'herramientas',
        title: 'Herramientas · Atlas',
        loadComponent: () =>
          import('./tools/components/tools-page/tools-page.component').then(
            (m) => m.ToolsPageComponent,
          ),
      },
      {
        path: 'herramientas/diagramas',
        title: 'Diagramas · Atlas',
        loadComponent: () =>
          import('./tools/diagrams/components/diagrams-page/diagrams-page.component').then(
            (m) => m.DiagramsPageComponent,
          ),
      },
      {
        path: 'herramientas/datos-prueba',
        title: 'Datos de prueba · Atlas',
        loadComponent: () =>
          import('./tools/test-data/components/test-data-page/test-data-page.component').then(
            (m) => m.TestDataPageComponent,
          ),
      },
      {
        path: 'espacios',
        title: 'Espacios · Atlas',
        loadComponent: () =>
          import('./workspaces/components/workspaces-page/workspaces-page.component').then(
            (m) => m.WorkspacesPageComponent,
          ),
      },
      {
        path: 'backups',
        title: 'Backups · Atlas',
        loadComponent: () =>
          import('./backups/backups-page.component').then((m) => m.BackupsPageComponent),
      },
      { path: '', redirectTo: 'panel', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'panel' },
];
