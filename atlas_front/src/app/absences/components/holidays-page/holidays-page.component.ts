import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { TabsComponent } from '../../../@core/components/tabs/tabs.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtDate, parseIso } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { PeopleService } from '../../../people/service/people.service';
import { Holiday, SCOPE_LABELS } from '../../model/absence';
import { AbsencesService } from '../../service/absences.service';
import { ABSENCE_TABS } from '../absences-page/absences-page.component';
import { HolidayFormComponent } from '../holiday-form/holiday-form.component';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

@Component({
  selector: 'app-holidays-page',
  imports: [IconComponent, PageHeaderComponent, TabsComponent, HolidayFormComponent],
  templateUrl: './holidays-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HolidaysPageComponent implements OnInit {
  tabs = ABSENCE_TABS;
  year = signal(new Date().getFullYear());
  holidays = signal<Holiday[]>([]);
  loaded = signal(false);
  cities = signal<string[]>([]);
  editing = signal<Holiday | null | undefined>(undefined);

  scopeLabels = SCOPE_LABELS;
  fmtDate = fmtDate;

  constructor(
    private service: AbsencesService,
    private dialogs: DialogService,
    private toasts: ToastService,
    peopleService: PeopleService,
  ) {
    peopleService.getAll().subscribe((people) =>
      this.cities.set([...new Set(people.map((p) => p.city).filter((c): c is string => !!c))].sort()),
    );
  }

  ngOnInit(): void {
    this.load();
  }

  weekday(iso: string): string {
    return WEEKDAYS[parseIso(iso).getDay()];
  }

  setYear(delta: number): void {
    this.year.set(this.year() + delta);
    this.load();
  }

  load(): void {
    this.service.holidays(this.year()).subscribe((h) => {
      this.holidays.set(h);
      this.loaded.set(true);
    });
  }

  loadNational(): void {
    this.service.loadNational(this.year()).subscribe({
      next: (r) => {
        this.toasts.success(
          r.added ? `Añadidos ${r.added} festivos nacionales de ${this.year()}.` : 'Ya estaban todos.',
        );
        this.load();
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }

  onSaved(): void {
    this.editing.set(undefined);
    this.toasts.success('Festivo guardado.');
    this.load();
  }

  async remove(h: Holiday): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar «${h.name}»?`,
      message: `Festivo del ${fmtDate(h.day)}.`,
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.deleteHoliday(h.id!).subscribe({
        next: () => this.load(),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
