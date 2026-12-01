import { ChangeDetectionStrategy, Component, ElementRef, OnInit, input, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { TaskNote } from '../../model/task';
import { TasksService } from '../../service/tasks.service';

const dateTime = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Notas fechadas de una tarea, las más recientes arriba. Cada cambio se guarda al momento */
@Component({
  selector: 'app-task-notes',
  imports: [IconComponent],
  templateUrl: './task-notes.component.html',
  styleUrl: './task-notes.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskNotesComponent implements OnInit {
  taskId = input.required<number>();

  notes = signal<TaskNote[]>([]);
  draft = signal('');
  editing = signal<number | null>(null);
  editText = signal('');
  sending = signal(false);

  constructor(
    private service: TasksService,
    private dialogs: DialogService,
    private toasts: ToastService,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngOnInit(): void {
    this.service.getNotes(this.taskId()).subscribe((notes) => this.notes.set(notes));
  }

  fmt(iso?: string): string {
    return iso ? dateTime.format(new Date(iso)).replace(/\./g, '') : '';
  }

  edited(n: TaskNote): boolean {
    return !!n.createdAt && !!n.updatedAt && new Date(n.updatedAt).getTime() - new Date(n.createdAt).getTime() > 1000;
  }

  /** Cmd/Ctrl + Intro guarda; Intro solo hace salto de línea */
  onKey(event: KeyboardEvent, action: () => void): void {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      action();
    }
  }

  add(): void {
    const body = this.draft().trim();
    if (!body || this.sending()) {
      return;
    }
    this.sending.set(true);
    this.service.addNote(this.taskId(), body).subscribe({
      next: (note) => {
        this.notes.update((list) => [note, ...list]);
        this.draft.set('');
        this.sending.set(false);
      },
      error: (err) => {
        this.sending.set(false);
        this.toasts.error(errorMessage(err, 'No se ha podido añadir la nota.'));
      },
    });
  }

  startEdit(note: TaskNote): void {
    this.editing.set(note.id!);
    this.editText.set(note.body);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLTextAreaElement>('.note textarea')?.focus());
  }

  cancelEdit(event?: Event): void {
    // Que el Escape no cierre también el diálogo de la tarea
    event?.stopPropagation();
    this.editing.set(null);
  }

  saveEdit(note: TaskNote): void {
    const body = this.editText().trim();
    if (!body || this.sending()) {
      return;
    }
    if (body === note.body) {
      this.editing.set(null);
      return;
    }
    this.sending.set(true);
    this.service.updateNote(this.taskId(), note.id!, body).subscribe({
      next: (updated) => {
        this.notes.update((list) => list.map((n) => (n.id === updated.id ? updated : n)));
        this.editing.set(null);
        this.sending.set(false);
      },
      error: (err) => {
        this.sending.set(false);
        this.toasts.error(errorMessage(err, 'No se ha podido guardar la nota.'));
      },
    });
  }

  async remove(note: TaskNote): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: '¿Borrar la nota?',
      message: 'No se puede deshacer.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.deleteNote(this.taskId(), note.id!).subscribe({
        next: () => this.notes.update((list) => list.filter((n) => n.id !== note.id)),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
