import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, input, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { ChecklistItem } from '../../model/task';
import { TasksService } from '../../service/tasks.service';

/** Checklist de una tarea: cada cambio se guarda al momento */
@Component({
  selector: 'app-task-checklist',
  imports: [IconComponent],
  templateUrl: './task-checklist.component.html',
  styleUrl: './task-checklist.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskChecklistComponent implements OnInit {
  taskId = input.required<number>();

  items = signal<ChecklistItem[]>([]);
  draft = signal('');
  editing = signal<number | null>(null);
  editText = signal('');

  done = computed(() => this.items().filter((i) => i.done).length);
  percent = computed(() => (this.items().length ? Math.round((this.done() / this.items().length) * 100) : 0));

  constructor(
    private service: TasksService,
    private toasts: ToastService,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngOnInit(): void {
    this.service.getChecklist(this.taskId()).subscribe((items) => this.items.set(items));
  }

  add(event?: Event): void {
    event?.preventDefault();
    const text = this.draft().trim();
    if (!text) {
      return;
    }
    this.draft.set('');
    this.service.addChecklistItem(this.taskId(), text).subscribe({
      next: (item) => this.items.update((list) => [...list, item]),
      error: (err) => {
        this.draft.set(text);
        this.toasts.error(errorMessage(err, 'No se ha podido añadir.'));
      },
    });
  }

  toggle(item: ChecklistItem): void {
    this.save({ ...item, done: !item.done });
  }

  startEdit(item: ChecklistItem): void {
    this.editing.set(item.id!);
    this.editText.set(item.text);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('.items .input')?.focus());
  }

  finishEdit(item: ChecklistItem, event?: Event): void {
    event?.preventDefault();
    if (this.editing() !== item.id) {
      return;
    }
    const text = this.editText().trim();
    this.editing.set(null);
    if (text && text !== item.text) {
      this.save({ ...item, text });
    }
  }

  cancelEdit(event: Event): void {
    // Que el Escape no cierre también el diálogo de la tarea
    event.stopPropagation();
    this.editing.set(null);
  }

  remove(item: ChecklistItem): void {
    this.items.update((list) => list.filter((i) => i.id !== item.id));
    this.service.deleteChecklistItem(this.taskId(), item.id!).subscribe({
      error: (err) => {
        this.toasts.error(errorMessage(err, 'No se ha podido borrar.'));
        this.ngOnInit();
      },
    });
  }

  /** Se cambia ya en pantalla y, si el servidor falla, se recarga */
  private save(item: ChecklistItem): void {
    this.items.update((list) => list.map((i) => (i.id === item.id ? item : i)));
    this.service.updateChecklistItem(this.taskId(), item).subscribe({
      error: (err) => {
        this.toasts.error(errorMessage(err, 'No se ha podido guardar.'));
        this.ngOnInit();
      },
    });
  }
}
