import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { daysUntil } from '../../../@core/utils/dates';
import { fmtNumber, shortDate } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import { Project } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  Task,
  TaskStatus,
  taskKey,
} from '../../model/task';
import { TasksService } from '../../service/tasks.service';
import { TaskFormComponent } from '../task-form/task-form.component';

@Component({
  selector: 'app-tasks-board',
  imports: [
    FormsModule,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    IconComponent,
    PageHeaderComponent,
    TaskFormComponent,
  ],
  templateUrl: './tasks-board.component.html',
  styleUrl: './tasks-board.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TasksBoardComponent implements OnInit {
  /** ?proyecto=ID desde la pantalla de proyectos */
  proyecto = input<string>();
  /** ?tarea=ID (desde un recordatorio) abre su ficha */
  tarea = input<string>();

  tasks = signal<Task[]>([]);
  projects = signal<Project[]>([]);
  people = signal<Person[]>([]);

  projectFilter = signal<number | null>(null);
  /** null = todos, -1 = sin asignar */
  personFilter = signal<number | null>(null);
  search = signal('');
  hideOldDone = signal(true);

  form = signal<{ task: Task | null; status: TaskStatus } | undefined>(undefined);

  statuses = TASK_STATUSES;
  statusLabels = TASK_STATUS_LABELS;
  priorityLabels = PRIORITY_LABELS;
  priorityColors = PRIORITY_COLORS;
  taskKey = taskKey;
  shortDate = shortDate;
  fmtNumber = fmtNumber;

  columns = computed(() => {
    const byStatus = new Map<TaskStatus, Task[]>(this.statuses.map((s) => [s, []]));
    this.tasks().forEach((t) => byStatus.get(t.status)!.push(t));
    return this.statuses.map((s) => ({ status: s, tasks: byStatus.get(s)! }));
  });

  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private service: TasksService,
    private dialogs: DialogService,
    private toasts: ToastService,
    projectsService: ProjectsService,
    peopleService: PeopleService,
    private router: Router,
  ) {
    projectsService.getAll().subscribe((p) => this.projects.set(p));
    peopleService.getAll().subscribe((p) => this.people.set(p));
    effect(() => {
      const id = Number(this.tarea());
      if (id) {
        untracked(() => this.openFromUrl(id));
      }
    });
  }

  /** Abre la ficha y quita ?tarea de la URL, para que el mismo enlace vuelva a abrirla */
  private openFromUrl(id: number): void {
    this.router.navigate([], { queryParams: { tarea: null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.service.getById(id).subscribe({
      next: (task) => this.form.set({ task, status: task.status }),
      error: (err) => this.toasts.error(errorMessage(err, 'La tarea ya no existe.')),
    });
  }

  ngOnInit(): void {
    const fromUrl = Number(this.proyecto());
    if (fromUrl) {
      this.projectFilter.set(fromUrl);
    }
    this.load();
  }

  load(): void {
    const person = this.personFilter();
    this.service
      .getAll({
        projectId: this.projectFilter(),
        assigneeId: person && person > 0 ? person : null,
        unassigned: person === -1,
        q: this.search().trim(),
        hideOldDone: this.hideOldDone(),
      })
      .subscribe((t) => this.tasks.set(t));
  }

  onSearch(value: string): void {
    this.search.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 250);
  }

  drop(event: CdkDragDrop<TaskStatus>): void {
    const task = event.item.data as Task;
    const status = event.container.data;
    if (task.status === status) {
      return;
    }
    // Se mueve ya en pantalla y, si el servidor falla, se recarga
    this.tasks.update((list) => list.map((t) => (t.id === task.id ? { ...t, status } : t)));
    this.service.setStatus(task.id!, status).subscribe({
      next: (updated) => this.tasks.update((list) => list.map((t) => (t.id === updated.id ? updated : t))),
      error: (err) => {
        this.toasts.error(errorMessage(err, 'No se ha podido mover la tarea.'));
        this.load();
      },
    });
  }

  overdue(t: Task): boolean {
    return t.status !== 'DONE' && !!t.dueDate && daysUntil(t.dueDate) < 0;
  }

  /** La checklist y las notas se guardan al momento: al cerrar se recargan sus contadores */
  onClosed(): void {
    this.form.set(undefined);
    this.load();
  }

  onSaved(): void {
    this.form.set(undefined);
    this.load();
  }

  async remove(task: Task): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar ${taskKey(task)}?`,
      message: 'No se puede deshacer.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(task.id!).subscribe({
        next: () => {
          this.form.set(undefined);
          this.load();
        },
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
