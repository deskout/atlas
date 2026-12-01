import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
import { TaskChecklistComponent } from '../task-checklist/task-checklist.component';
import { TaskNotesComponent } from '../task-notes/task-notes.component';

@Component({
  selector: 'app-task-form',
  imports: [FormsModule, IconComponent, TaskChecklistComponent, TaskNotesComponent],
  templateUrl: './task-form.component.html',
  styles: `
    .task-extras {
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding-top: 16px;
      border-top: 1px solid var(--color-border);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class TaskFormComponent implements OnInit {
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
  taskKey = taskKey;

  project = signal<number | null>(null);
  title = signal('');
  description = signal('');
  taskStatus = signal<TaskStatus>('BACKLOG');
  priority = signal(2);
  assignee = signal<number | null>(null);
  estimate = signal<number | null>(null);
  startDate = signal('');
  dueDate = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(
    private service: TasksService,
    projectsService: ProjectsService,
    peopleService: PeopleService,
  ) {
    projectsService.getAll().subscribe((p) => this.projects.set(p));
    peopleService.getAll().subscribe((p) => this.people.set(p));
  }

  ngOnInit(): void {
    const t = this.task();
    if (t) {
      this.project.set(t.projectId);
      this.title.set(t.title);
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

  /** Al crear solo se ofrecen los proyectos no cerrados (y el actual, si lo está) */
  selectableProjects(): Project[] {
    return this.projects().filter((p) => p.status !== 'CLOSED' || p.id === this.project());
  }

  submit(): void {
    const pid = this.project();
    if (!pid || !this.title().trim() || this.submitting()) {
      return;
    }
    const est = this.estimate();
    const data: Task = {
      projectId: pid,
      title: this.title().trim(),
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
