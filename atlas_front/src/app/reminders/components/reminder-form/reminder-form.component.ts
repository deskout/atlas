import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { REPEAT_OPTIONS, Reminder, ReminderRepeat, at9, inMinutes, localIso } from '../../model/reminder';
import { RemindersService } from '../../service/reminders.service';

/** Diálogo de crear o editar un recordatorio. Lo monta el shell con lo que haya en RemindersService.editing */
@Component({
  selector: 'app-reminder-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './reminder-form.component.html',
  styleUrl: './reminder-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderFormComponent implements OnInit {
  item = input.required<Reminder>();

  repeatOptions = REPEAT_OPTIONS;
  presets = [
    { label: 'En 1 h', at: () => inMinutes(60) },
    { label: 'En 3 h', at: () => inMinutes(180) },
    { label: 'Mañana 9:00', at: () => at9(1) },
    { label: 'Lunes 9:00', at: () => at9('monday') },
  ];

  text = signal('');
  /** yyyy-MM-ddTHH:mm, el formato de <input type="datetime-local"> */
  when = signal('');
  repeat = signal<ReminderRepeat>('NONE');
  linkLabel = signal<string | null>(null);

  submitting = signal(false);
  error = signal('');

  constructor(
    private service: RemindersService,
    destroyRef: DestroyRef,
  ) {
    // Escape en fase de captura (window va antes que document): cierra este diálogo sin que llegue a la ficha o al panel de debajo
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    destroyRef.onDestroy(() => window.removeEventListener('keydown', onKey, true));
  }

  ngOnInit(): void {
    const r = this.item();
    this.text.set(r.text);
    this.when.set((r.remindAt || localIso(inMinutes(60))).slice(0, 16));
    this.repeat.set(r.repeatMode);
    this.linkLabel.set(r.linkLabel ?? null);
  }

  setPreset(at: Date): void {
    this.when.set(localIso(at).slice(0, 16));
  }

  removeLink(): void {
    this.linkLabel.set(null);
  }

  close(): void {
    this.service.editing.set(undefined);
  }

  submit(): void {
    if (!this.text().trim() || !this.when() || this.submitting()) {
      return;
    }
    const r = this.item();
    const keepLink = this.linkLabel() !== null;
    const data: Reminder = {
      text: this.text().trim(),
      remindAt: `${this.when()}:00`,
      repeatMode: this.repeat(),
      taskId: keepLink ? (r.taskId ?? null) : null,
      personId: keepLink ? (r.personId ?? null) : null,
      oneOnOneId: keepLink ? (r.oneOnOneId ?? null) : null,
      done: r.id ? false : undefined,
    };
    this.submitting.set(true);
    this.error.set('');
    (r.id ? this.service.update(r.id, data) : this.service.create(data)).subscribe({
      next: () => this.service.editing.set(undefined),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
