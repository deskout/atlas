import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Application } from '../../../applications/model/application';
import { ApplicationsService } from '../../../applications/service/applications.service';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import { Project } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  Task,
  TaskStatus,
  taskKey,
} from '../../model/task';
import { TasksService } from '../../service/tasks.service';
import { RemindersService } from '../../../reminders/service/reminders.service';
import { TaskChecklistComponent } from '../task-checklist/task-checklist.component';
import { TaskNotesComponent } from '../task-notes/task-notes.component';

/** Separador entre el código de la aplicación y el texto del título */
const TITLE_SEP = ' - ';

@Component({
  selector: 'app-task-form',
  imports: [FormsModule, IconComponent, TaskChecklistComponent, TaskNotesComponent],
  templateUrl: './task-form.component.html',
  styles: `
    /* Ficha pensada para 1920×1080: ancha, en columnas y sin scroll en la propia ficha */
    .task-dialog {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'head' 'main' 'actions';
      gap: 16px 28px;
      max-width: 620px;
      overflow: hidden;
    }

    .task-dialog.has-extras {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr) auto;
      grid-template-areas:
        'head head'
        'main notes'
        'main checklist'
        'actions actions';
      max-width: min(1075px, calc(100vw - 32px));
      height: min(880px, calc(100dvh - 32px));
    }

    .form-head { grid-area: head; }
    .form-head .remind { margin-left: auto; }
    .dialog-actions { grid-area: actions; align-items: center; }
    .dialog-actions .form-error { flex: 1; }

    .col-main {
      grid-area: main;
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-height: 0;
    }

    .form-row-2 { grid-template-columns: 1fr 1fr; }

    .title-row { display: flex; gap: 8px; }
    .title-row > input { flex: 1; min-width: 0; }
    .title-app { flex: 0 0 auto; width: 220px; }

    .has-extras .field-desc { flex: 1; min-height: 0; }
    .has-extras .field-desc textarea { flex: 1; min-height: 80px; resize: none; }

    .col-panel {
      min-height: 0;
      padding-left: 28px;
      margin-left: -14px;
      border-left: 1px solid var(--color-border);
    }

    app-task-notes { padding-bottom: 16px; }
    app-task-checklist {
      grid-area: checklist;
      margin-top: -16px;
      padding-top: 20px;
      border-top: 1px solid var(--color-border);
    }
    app-task-notes { grid-area: notes; }

    /* Pantallas estrechas: vuelve a una sola columna con scroll */
    @media (max-width: 900px) {
      .task-dialog.has-extras {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: none;
        grid-template-areas: 'head' 'main' 'notes' 'checklist' 'actions';
        height: auto;
        max-width: 680px;
        overflow-y: auto;
      }
      .col-panel { padding: 16px 0 0; margin: 0; border-left: 0; border-top: 1px solid var(--color-border); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class TaskFormComponent implements OnInit, AfterViewInit {
  task = input<Task | null>(null);
  projectId = input<number | null>(null);
  status = input<TaskStatus>('BACKLOG');
  saved = output<Task>();
  closed = output<void>();
  deleted = output<Task>();

  statuses = TASK_STATUSES.map((s) => [s, TASK_STATUS_LABELS[s]] as const);
  priorities = Object.entries(PRIORITY_LABELS).map(([k, v]) => [Number(k), v] as const);
  projects = signal<Project[]>([]);
  people = signal<Person[]>([]);
  applications = signal<Application[]>([]);
  taskKey = taskKey;

  project = signal<number | null>(null);
  /** Texto del título, sin el código de la aplicación */
  title = signal('');
  /** Código de la aplicación que prefija el título */
  appCode = signal<string | null>(null);
  description = signal('');
  taskStatus = signal<TaskStatus>('BACKLOG');
  priority = signal(2);
  assignee = signal<number | null>(null);
  estimate = signal<number | null>(null);
  startDate = signal('');
  dueDate = signal('');

  submitting = signal(false);
  error = signal('');

  private titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  constructor(
    private service: TasksService,
    projectsService: ProjectsService,
    peopleService: PeopleService,
    applicationsService: ApplicationsService,
    private reminders: RemindersService,
  ) {
    projectsService.getAll().subscribe((p) => this.projects.set(p));
    peopleService.getAll().subscribe((p) => this.people.set(p));
    applicationsService.getAll().subscribe((a) => {
      this.applications.set(a);
      this.splitTitle();
    });
  }

  ngOnInit(): void {
    const t = this.task();
    if (t) {
      this.project.set(t.projectId);
      this.title.set(t.title);
      this.splitTitle();
      this.description.set(t.description);
      this.taskStatus.set(t.status);
      this.priority.set(t.priority);
      this.assignee.set(t.assigneeId);
      this.estimate.set(t.estimateHours);
      this.startDate.set(t.startDate ?? '');
      this.dueDate.set(t.dueDate ?? '');
    } else {
      this.project.set(this.projectId());
      this.taskStatus.set(this.status());
    }
  }

  /** Al crear, el foco va directo al título; al editar no se toca */
  ngAfterViewInit(): void {
    if (!this.task()) {
      setTimeout(() => this.titleInput()?.nativeElement.focus());
    }
  }

  /** Al crear solo se ofrecen los proyectos no cerrados (y el actual, si lo está) */
  selectableProjects(): Project[] {
    return this.projects().filter((p) => p.status !== 'CLOSED' || p.id === this.project());
  }

  /** Solo las aplicaciones activas (y la ya elegida, aunque haya dejado de estarlo) */
  selectableApps(): Application[] {
    return this.applications().filter((a) => a.status === 'ACTIVE' || a.code === this.appCode());
  }

  /** Si el título de la tarea empieza por «CÓDIGO - », separa la aplicación del texto */
  private splitTitle(): void {
    const t = this.task();
    if (!t || this.appCode()) {
      return;
    }
    const app = [...this.applications()]
      .sort((a, b) => b.code.length - a.code.length)
      .find((a) => a.code && t.title.startsWith(`${a.code}${TITLE_SEP}`));
    if (app && this.title() === t.title) {
      this.appCode.set(app.code);
      this.title.set(t.title.slice(app.code.length + TITLE_SEP.length));
    }
  }

  /** Título completo: código de la aplicación + texto */
  private fullTitle(): string {
    const text = this.title().trim();
    const code = this.appCode();
    return code ? `${code}${TITLE_SEP}${text}` : text;
  }

  /** Recordatorio enlazado a esta tarea */
  remind(t: Task): void {
    this.reminders.openNew({ taskId: t.id, linkLabel: `${taskKey(t)} · ${t.title}` });
  }

  submit(): void {
    const pid = this.project();
    if (!pid || !this.title().trim() || this.submitting()) {
      return;
    }
    const est = this.estimate();
    const data: Task = {
      projectId: pid,
      title: this.fullTitle(),
      description: this.description(),
      status: this.taskStatus(),
      priority: Number(this.priority()),
      assigneeId: this.assignee(),
      estimateHours: est === null || (est as unknown) === '' ? null : Number(est),
      startDate: this.startDate() || null,
      dueDate: this.dueDate() || null,
    };
    const existing = this.task();
    this.submitting.set(true);
    this.error.set('');
    (existing ? this.service.update(existing.id!, data) : this.service.create(data)).subscribe({
      next: (t) => this.saved.emit(t),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
