import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { REPEAT_LABELS, Reminder, at9, inMinutes, localIso, reminderLink, whenLabel } from '../../model/reminder';
import { RemindersService } from '../../service/reminders.service';

/** Panel de la campana: los que ya tocan, los próximos y un campo para apuntar uno rápido */
@Component({
  selector: 'app-reminders-panel',
  imports: [FormsModule, NgTemplateOutlet, IconComponent],
  templateUrl: './reminders-panel.component.html',
  styleUrl: './reminders-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class RemindersPanelComponent implements OnInit {
  quickText = signal('');
  repeatLabels: Record<string, string> = REPEAT_LABELS;
  whenLabel = whenLabel;
  hasLink = (r: Reminder) => !!reminderLink(r);

  snoozeOptions = [
    { label: '10 min', at: () => inMinutes(10) },
    { label: '1 h', at: () => inMinutes(60) },
    { label: 'Mañana', at: () => at9(1) },
  ];

  due = computed(() => this.service.due());
  upcoming = computed(() => {
    const due = new Set(this.due());
    return this.service.reminders().filter((r) => !r.done && !due.has(r));
  });

  constructor(
    public service: RemindersService,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.service.askPermission();
    this.service.refresh();
  }

  close(): void {
    this.service.panelOpen.set(false);
  }

  onEscape(): void {
    // Con el diálogo de un recordatorio abierto, Escape es para él
    if (this.service.editing() === undefined) {
      this.close();
    }
  }

  /** Apuntar rápido: dentro de una hora; para elegir hora, el diálogo */
  addQuick(): void {
    const text = this.quickText().trim();
    if (!text) {
      return;
    }
    this.service.create({ text, remindAt: localIso(inMinutes(60)), repeatMode: 'NONE' }).subscribe({
      next: (r) => {
        this.quickText.set('');
        this.toasts.success(`Te lo recuerdo ${whenLabel(r.remindAt)}`);
      },
      error: (err) => this.toasts.error(errorMessage(err, 'No se ha podido guardar.')),
    });
  }

  /** El texto escrito pasa al diálogo, para poner hora y repetición */
  addWithOptions(): void {
    this.service.openNew({ text: this.quickText().trim() });
    this.quickText.set('');
  }

  edit(r: Reminder): void {
    this.service.editing.set(r);
  }

  done(r: Reminder): void {
    this.service.done(r).subscribe({
      next: (next) => {
        if (!next.done) {
          this.toasts.info(`Siguiente: ${whenLabel(next.remindAt)}`);
        }
      },
      error: (err) => this.toasts.error(errorMessage(err, 'No se ha podido marcar.')),
    });
  }

  snooze(r: Reminder, until: Date): void {
    this.service.snooze(r, until).subscribe({
      next: (next) => this.toasts.info(`Pospuesto hasta ${whenLabel(next.remindAt)}`),
      error: (err) => this.toasts.error(errorMessage(err, 'No se ha podido posponer.')),
    });
  }

  async remove(r: Reminder): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: 'Borrar recordatorio',
      message: `¿Borrar «${r.text}»?`,
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(r).subscribe({
        error: (err) => this.toasts.error(errorMessage(err, 'No se ha podido borrar.')),
      });
    }
  }
}
