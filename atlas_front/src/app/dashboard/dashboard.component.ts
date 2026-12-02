import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../@core/components/page-header/page-header.component';
import { SpotlightDirective } from '../@core/directives/spotlight.directive';
import { daysUntil } from '../@core/utils/dates';
import { fmtHours, fmtNumber, shortDate } from '../@core/utils/format';
import { KIND_COLORS, KIND_LABELS } from '../absences/model/absence';
import { ToastService } from '../@core/services/toast.service';
import { errorMessage } from '../@core/utils/http-error';
import { TaskPickerComponent } from '../tasks/components/task-picker/task-picker.component';
import { PRIORITY_LABELS, Task, taskKey } from '../tasks/model/task';
import { TasksService } from '../tasks/service/tasks.service';
import { Dashboard } from './model/dashboard';
import { DashboardService } from './service/dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [IconComponent, PageHeaderComponent, SpotlightDirective, RouterLink, TaskPickerComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  data = signal<Dashboard | null>(null);
  /** Persona con el minibuscador de tareas abierto */
  picking = signal<number | null>(null);
  assigning = signal(false);

  kindLabels = KIND_LABELS;
  kindColors = KIND_COLORS;
  priorityLabels = PRIORITY_LABELS;
  taskKey = taskKey;
  daysUntil = daysUntil;
  shortDate = shortDate;
  fmtHours = fmtHours;
  fmtNumber = fmtNumber;

  greeting = new Date().getHours() < 14 ? 'Buenos días' : 'Buenas tardes';

  constructor(
    private dashboardService: DashboardService,
    private tasksService: TasksService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.dashboardService.get().subscribe((d) => this.data.set(d));
  }

  togglePicker(personId: number): void {
    this.picking.set(this.picking() === personId ? null : personId);
  }

  /** Se asigna y pasa a «En curso», que es lo que enseña esta sección */
  assign(task: Task, personId: number, name: string): void {
    this.picking.set(null);
    this.assigning.set(true);
    this.tasksService.assign(task.id!, personId, 'DOING').subscribe({
      next: (t) => {
        this.assigning.set(false);
        this.toasts.success(`${taskKey(t)} asignada a ${name}`);
        this.load();
      },
      error: (err) => {
        this.assigning.set(false);
        this.toasts.error(errorMessage(err, 'No se ha podido asignar la tarea.'));
      },
    });
  }

  /** "Vencida hace 2 días", "Vence hoy", "Vence en 3 días" */
  dueText(iso: string): { text: string; late: boolean } {
    const days = daysUntil(iso);
    if (days < 0) {
      return { text: `Vencida hace ${-days} ${days === -1 ? 'día' : 'días'}`, late: true };
    }
    if (days === 0) {
      return { text: 'Vence hoy', late: true };
    }
    return { text: `Vence en ${days} ${days === 1 ? 'día' : 'días'}`, late: false };
  }
}
