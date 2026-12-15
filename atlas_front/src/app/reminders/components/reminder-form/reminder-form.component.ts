import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { REPEAT_OPTIONS, Reminder, ReminderRepeat, at9, inMinutes, localIso } from '../../model/reminder';
import { RemindersService } from '../../service/reminders.service';

/** Tamaño del selector de hora (el ancho, como en el CSS), para que no se salga de la ventana */
const CLOCK_WIDTH = 296;
const CLOCK_HEIGHT = 240;

const twoDigits = (n: number) => String(n).padStart(2, '0');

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
  // Fecha y hora en campos separados: con un datetime-local, Atlas.app (WebKit) abre el calendario también al pulsar la hora
  day = signal('');
  time = signal('');
  /** yyyy-MM-ddTHH:mm; vacío si falta la fecha o la hora */
  when = computed(() => (this.day() && this.time() ? `${this.day()}T${this.time().slice(0, 5)}` : ''));
  /** Selector de hora: dónde se pinta; null = cerrado. WebKit no trae ninguno para <input type="time"> */
  clock = signal<{ left: number; top: number } | null>(null);
  hours = Array.from({ length: 24 }, (_, i) => twoDigits(i));
  minutes = Array.from({ length: 12 }, (_, i) => twoDigits(i * 5));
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
        // Con el selector de hora abierto, Escape solo lo cierra a él
        if (this.clock()) {
          this.clock.set(null);
        } else {
          this.close();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    destroyRef.onDestroy(() => window.removeEventListener('keydown', onKey, true));
  }

  ngOnInit(): void {
    const r = this.item();
    this.text.set(r.text);
    // Uno nuevo: hoy, a la hora actual en punto
    this.setWhen(r.remindAt || `${localIso(new Date()).slice(0, 13)}:00`);
    this.repeat.set(r.repeatMode);
    this.linkLabel.set(r.linkLabel ?? null);
  }

  setPreset(at: Date): void {
    this.setWhen(localIso(at));
  }

  private setWhen(iso: string): void {
    this.day.set(iso.slice(0, 10));
    this.time.set(iso.slice(11, 16));
  }

  openClock(field: HTMLElement): void {
    const box = field.getBoundingClientRect();
    const below = box.bottom + 6;
    this.clock.set({
      left: Math.max(8, Math.min(box.left, window.innerWidth - CLOCK_WIDTH - 8)),
      top: below + CLOCK_HEIGHT <= window.innerHeight ? below : Math.max(8, box.top - CLOCK_HEIGHT - 6),
    });
  }

  pickHour(hour: string): void {
    this.time.set(`${hour}:${this.time().slice(3, 5) || '00'}`);
  }

  /** Los minutos son lo último que se elige: se cierra */
  pickMinute(minute: string): void {
    this.time.set(`${this.time().slice(0, 2) || twoDigits(new Date().getHours())}:${minute}`);
    this.clock.set(null);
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
