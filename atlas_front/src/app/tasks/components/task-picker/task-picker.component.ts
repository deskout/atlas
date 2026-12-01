import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PRIORITY_COLORS, TASK_STATUS_LABELS, Task, taskKey } from '../../model/task';
import { TasksService } from '../../service/tasks.service';

/** Sin mayúsculas ni tildes, para buscar */
function norm(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Minibuscador de tareas abiertas para asignarlas a una persona. Primero las suyas que no están
 * en curso, luego las sin asignar y al final las de otros. Flechas + Intro, o clic; Escape cierra.
 */
@Component({
  selector: 'app-task-picker',
  imports: [IconComponent],
  templateUrl: './task-picker.component.html',
  styleUrl: './task-picker.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:mousedown)': 'onOutside($event)',
    '(keydown.escape)': 'onEscape($event)',
  },
})
export class TaskPickerComponent implements OnInit {
  personId = input.required<number>();
  personName = input('');
  picked = output<Task>();
  closed = output<void>();

  private searchBox = viewChild<ElementRef<HTMLInputElement>>('search');

  tasks = signal<Task[] | null>(null);
  query = signal('');
  active = signal(0);

  statusLabels = TASK_STATUS_LABELS;
  priorityColors = PRIORITY_COLORS;
  taskKey = taskKey;

  results = computed(() => {
    const me = this.personId();
    const q = norm(this.query().trim());
    const rank = (t: Task) => (t.assigneeId === me ? 0 : t.assigneeId === null ? 1 : 2);
    return (this.tasks() ?? [])
      .filter((t) => !(t.assigneeId === me && t.status === 'DOING'))
      .filter((t) => !q || norm(`${taskKey(t)} ${t.title} ${t.projectName ?? ''}`).includes(q))
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 30);
  });

  constructor(
    private service: TasksService,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngOnInit(): void {
    this.service.getAll({ onlyOpen: true, hideOldDone: false }).subscribe((t) => this.tasks.set(t));
    setTimeout(() => this.searchBox()?.nativeElement.focus());
  }

  onQuery(value: string): void {
    this.query.set(value);
    this.active.set(0);
  }

  onKey(event: KeyboardEvent): void {
    const count = this.results().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (count) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.active.set((this.active() + step + count) % count);
        this.host.nativeElement.querySelector('.results .active')?.scrollIntoView({ block: 'nearest' });
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const t = this.results()[this.active()];
      if (t) {
        this.picked.emit(t);
      }
    }
  }

  onOutside(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    // El botón que lo abre ya lo cierra con su clic: si no, se cerraría y volvería a abrirse
    const opener = this.host.nativeElement.parentElement?.querySelector('button.assign');
    if (opener?.contains(target)) {
      return;
    }
    if (!this.host.nativeElement.contains(target)) {
      this.closed.emit();
    }
  }

  onEscape(event: Event): void {
    event.stopPropagation();
    this.closed.emit();
  }
}
