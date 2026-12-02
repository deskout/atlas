import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { TabsComponent } from '../../../@core/components/tabs/tabs.component';
import { ToastService } from '../../../@core/services/toast.service';
import { todayIso } from '../../../@core/utils/dates';
import {
  MONTHS,
  WEEKDAY_INITIALS,
  fmtDate,
  isWeekend,
  monthRange,
  parseIso,
} from '../../../@core/utils/format';
import {
  ABSENCE_STATUS_LABELS,
  Absence,
  Availability,
  KIND_COLORS,
  KIND_LABELS,
  carryOverYear,
} from '../../model/absence';
import { AbsencesService } from '../../service/absences.service';
import { AbsenceFormComponent } from '../absence-form/absence-form.component';

export const ABSENCE_TABS = [
  { path: '/ausencias', label: 'Calendario' },
  { path: '/festivos', label: 'Festivos' },
];

interface DayCell {
  day: string;
  absence?: Absence;
  holiday?: string;
  /** La ausencia consume este día (no es fin de semana ni festivo) */
  counts: boolean;
}

@Component({
  selector: 'app-absences-page',
  imports: [IconComponent, PageHeaderComponent, TabsComponent, AbsenceFormComponent],
  templateUrl: './absences-page.component.html',
  styleUrl: './absences-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AbsencesPageComponent implements OnInit {
  tabs = ABSENCE_TABS;
  year = signal(new Date().getFullYear());
  month = signal(new Date().getMonth());
  rows = signal<Availability[]>([]);
  list = signal<Absence[]>([]);
  today = todayIso();

  /** undefined = cerrado */
  form = signal<{ absence: Absence | null; personId: number | null; day: string | null } | undefined>(
    undefined,
  );

  kindLabels = KIND_LABELS;
  kindColors = KIND_COLORS;
  kinds = Object.entries(KIND_LABELS) as [keyof typeof KIND_LABELS, string][];
  statusLabels = ABSENCE_STATUS_LABELS;
  fmtDate = fmtDate;
  isWeekend = isWeekend;
  carryOverYear = carryOverYear;

  title = computed(() => `${MONTHS[this.month()]} ${this.year()}`);

  days = computed(() => {
    const [from, to] = monthRange(this.year(), this.month());
    const out: { iso: string; num: number; initial: string }[] = [];
    for (let d = parseIso(from); d <= parseIso(to); d.setDate(d.getDate() + 1)) {
      const iso = `${from.slice(0, 8)}${String(d.getDate()).padStart(2, '0')}`;
      out.push({ iso, num: d.getDate(), initial: WEEKDAY_INITIALS[d.getDay()] });
    }
    return out;
  });

  grid = computed(() =>
    this.rows().map((r) => ({
      ...r,
      cells: this.days().map(
        (d): DayCell => {
          const holiday = r.holidays[d.iso];
          const absence = r.absences.find((a) => a.startDate <= d.iso && a.endDate >= d.iso);
          return { day: d.iso, holiday, absence, counts: !!absence && !holiday && !isWeekend(d.iso) };
        },
      ),
    })),
  );

  constructor(
    private service: AbsencesService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  move(delta: number): void {
    const m = this.month() + delta;
    this.year.set(this.year() + Math.floor(m / 12));
    this.month.set(((m % 12) + 12) % 12);
    this.load();
  }

  goToday(): void {
    this.year.set(new Date().getFullYear());
    this.month.set(new Date().getMonth());
    this.load();
  }

  load(): void {
    const [from, to] = monthRange(this.year(), this.month());
    this.service.availability(from, to).subscribe((r) => this.rows.set(r));
    this.service.getBetween(from, to).subscribe((l) => this.list.set(l));
  }

  cellClick(personId: number, cell: DayCell): void {
    if (cell.absence) {
      this.form.set({ absence: cell.absence, personId: null, day: null });
    } else {
      this.form.set({ absence: null, personId, day: cell.day });
    }
  }

  cellTitle(name: string, cell: DayCell): string {
    if (cell.holiday) {
      return `Festivo: ${cell.holiday}`;
    }
    if (cell.absence) {
      const a = cell.absence;
      const of = carryOverYear(a) ? ` de ${carryOverYear(a)}` : '';
      return `${name}: ${KIND_LABELS[a.kind]}${of} (${ABSENCE_STATUS_LABELS[a.status].toLowerCase()})${a.notes ? '\n' + a.notes : ''}`;
    }
    return `${name} · ${fmtDate(cell.day)}\nClic para añadir una ausencia`;
  }

  onSaved(message = 'Ausencia guardada.'): void {
    this.form.set(undefined);
    this.toasts.success(message);
    this.load();
  }
}
