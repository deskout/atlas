import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { todayIso } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import {
  ABSENCE_STATUS_LABELS,
  Absence,
  AbsenceKind,
  AbsenceStatus,
  KIND_LABELS,
} from '../../model/absence';
import { AbsencesService } from '../../service/absences.service';

@Component({
  selector: 'app-absence-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './absence-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class AbsenceFormComponent implements OnInit {
  absence = input<Absence | null>(null);
  /** Valores iniciales al crear desde una celda del calendario */
  personId = input<number | null>(null);
  day = input<string | null>(null);
  saved = output<void>();
  closed = output<void>();
  deleted = output<void>();

  kinds = Object.entries(KIND_LABELS) as [AbsenceKind, string][];
  statuses = Object.entries(ABSENCE_STATUS_LABELS) as [AbsenceStatus, string][];
  people = signal<Person[]>([]);

  person = signal<number | null>(null);
  kind = signal<AbsenceKind>('VACATION');
  status = signal<AbsenceStatus>('APPROVED');
  startDate = signal(todayIso());
  endDate = signal(todayIso());
  notes = signal('');
  daysInfo = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(
    private service: AbsencesService,
    private dialogs: DialogService,
    peopleService: PeopleService,
  ) {
    peopleService.getAll().subscribe((p) => this.people.set(p));
  }

  ngOnInit(): void {
    const a = this.absence();
    if (a) {
      this.person.set(a.personId);
      this.kind.set(a.kind);
      this.status.set(a.status);
      this.startDate.set(a.startDate);
      this.endDate.set(a.endDate);
      this.notes.set(a.notes);
    } else {
      this.person.set(this.personId());
      if (this.day()) {
        this.startDate.set(this.day()!);
        this.endDate.set(this.day()!);
      }
    }
    this.updateDays();
  }

  setStart(value: string): void {
    this.startDate.set(value);
    if (value && this.endDate() < value) {
      this.endDate.set(value);
    }
    this.updateDays();
  }

  updateDays(): void {
    const [from, to] = [this.startDate(), this.endDate()];
    if (!from || !to || to < from) {
      this.daysInfo.set(to && from && to < from ? 'La fecha de fin es anterior a la de inicio.' : '');
      return;
    }
    this.service.workingDays(this.person(), from, to).subscribe((r) => {
      const extra = r.holidays ? ` (descontados ${r.holidays} festivos)` : '';
      this.daysInfo.set(`${r.workingDays} ${r.workingDays === 1 ? 'día laborable' : 'días laborables'}${extra}`);
    });
  }

  submit(): void {
    const pid = this.person();
    if (!pid || this.submitting()) {
      return;
    }
    const data: Absence = {
      personId: pid,
      kind: this.kind(),
      status: this.status(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      notes: this.notes(),
    };
    const existing = this.absence();
    this.submitting.set(true);
    this.error.set('');
    // Aviso si se solapa con otra ausencia de la misma persona
    this.service.overlapping(pid, data.startDate, data.endDate, existing?.id).subscribe({
      next: async (overlaps) => {
        if (
          overlaps.length &&
          !(await this.dialogs.confirm({
            title: 'Se solapa con otra ausencia',
            message: `Esta persona ya tiene una ausencia en esas fechas. ¿Guardar igualmente?`,
            acceptText: 'Guardar',
          }))
        ) {
          this.submitting.set(false);
          return;
        }
        (existing ? this.service.update(existing.id!, data) : this.service.create(data)).subscribe({
          next: () => this.saved.emit(),
          error: (err) => this.fail(err),
        });
      },
      error: (err) => this.fail(err),
    });
  }

  async remove(): Promise<void> {
    const a = this.absence();
    if (!a) {
      return;
    }
    const ok = await this.dialogs.confirm({
      title: '¿Borrar esta ausencia?',
      message: 'No se puede deshacer.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(a.id!).subscribe({
        next: () => this.deleted.emit(),
        error: (err) => this.fail(err),
      });
    }
  }

  private fail(err: unknown): void {
    this.submitting.set(false);
    this.error.set(errorMessage(err, 'No se ha podido guardar.'));
  }
}
