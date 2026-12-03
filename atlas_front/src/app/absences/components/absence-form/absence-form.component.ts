import { ChangeDetectionStrategy, Component, OnInit, computed, input, output, signal } from '@angular/core';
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
  /** Días laborables del rango elegido */
  workingDays = signal(0);
  /** Año al que se imputan las vacaciones */
  vacationYear = signal(new Date().getFullYear());
  /** Lo gastado ese año sin contar esta ausencia */
  balance = signal<{ year: number; total: number; used: number } | null>(null);

  /** Los responsables no llevan cupo de vacaciones: se les pueden poner, pero sin contador */
  isBoss = computed(() => this.people().find((p) => p.id === this.person())?.superior ?? false);

  /** Las vacaciones pueden ser del año en que empiezan o días sobrantes del anterior */
  vacationYears = computed(() => {
    const y = Number(this.startDate().slice(0, 4));
    return y ? [y, y - 1] : [];
  });

  balanceInfo = computed(() => {
    const b = this.balance();
    if (this.kind() !== 'VACATION' || this.isBoss() || !b || b.year !== this.vacationYear()) {
      return null;
    }
    const used = b.used + this.workingDays();
    const left = b.total - used;
    return {
      text: `Vacaciones de ${b.year}: con estas, ${used} de ${b.total} días` +
        (left >= 0 ? ` (quedan ${left})` : ` (te pasas en ${-left})`),
      over: left < 0,
    };
  });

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
      this.vacationYear.set(a.vacationYear ?? Number(a.startDate.slice(0, 4)));
      this.notes.set(a.notes);
    } else {
      this.person.set(this.personId());
      if (this.day()) {
        this.startDate.set(this.day()!);
        this.endDate.set(this.day()!);
      }
      this.vacationYear.set(Number(this.startDate().slice(0, 4)));
    }
    this.updateDays();
    this.updateBalance();
  }

  setStart(value: string): void {
    this.startDate.set(value);
    if (value && this.endDate() < value) {
      this.endDate.set(value);
    }
    // Si el año elegido ya no es válido para la nueva fecha, el del inicio
    if (value && !this.vacationYears().includes(this.vacationYear())) {
      this.setVacationYear(Number(value.slice(0, 4)));
    }
    this.updateDays();
  }

  setVacationYear(year: number): void {
    this.vacationYear.set(year);
    this.updateBalance();
  }

  updateBalance(): void {
    const pid = this.person();
    if (!pid || this.kind() !== 'VACATION' || !this.vacationYear()) {
      this.balance.set(null);
      return;
    }
    this.service.vacationBalance(pid, this.vacationYear(), this.absence()?.id).subscribe((b) => this.balance.set(b));
  }

  updateDays(): void {
    const [from, to] = [this.startDate(), this.endDate()];
    if (!from || !to || to < from) {
      this.workingDays.set(0);
      this.daysInfo.set(to && from && to < from ? 'La fecha de fin es anterior a la de inicio.' : '');
      return;
    }
    this.service.workingDays(this.person(), from, to).subscribe((r) => {
      this.workingDays.set(r.workingDays);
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
      vacationYear: this.kind() === 'VACATION' ? this.vacationYear() : null,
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
