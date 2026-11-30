import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { todayIso } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import { REGIONS } from '../../../people/model/person';
import { Holiday, HolidayScope, SCOPE_LABELS } from '../../model/absence';
import { AbsencesService } from '../../service/absences.service';

@Component({
  selector: 'app-holiday-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './holiday-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class HolidayFormComponent implements OnInit {
  holiday = input<Holiday | null>(null);
  /** Municipios de las fichas, para sugerirlos */
  cities = input<string[]>([]);
  saved = output<void>();
  closed = output<void>();

  scopes = Object.entries(SCOPE_LABELS) as [HolidayScope, string][];
  regions = REGIONS;

  day = signal(todayIso());
  name = signal('');
  scope = signal<HolidayScope>('REGIONAL');
  area = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(private service: AbsencesService) {}

  ngOnInit(): void {
    const h = this.holiday();
    if (h) {
      this.day.set(h.day);
      this.name.set(h.name);
      this.scope.set(h.scope);
      this.area.set(h.area ?? '');
    }
  }

  hint(): string {
    return {
      NATIONAL: 'Aplica a todo el equipo.',
      REGIONAL: 'Aplica a quien tenga esa comunidad autónoma en su ficha.',
      LOCAL: 'Aplica a quien tenga ese municipio en su ficha.',
    }[this.scope()];
  }

  valid(): boolean {
    return !!this.day() && !!this.name().trim() && (this.scope() === 'NATIONAL' || !!this.area().trim());
  }

  submit(): void {
    if (!this.valid() || this.submitting()) {
      return;
    }
    const data: Holiday = {
      day: this.day(),
      name: this.name().trim(),
      scope: this.scope(),
      area: this.scope() === 'NATIONAL' ? null : this.area().trim(),
    };
    const existing = this.holiday();
    this.submitting.set(true);
    (existing ? this.service.updateHoliday(existing.id!, data) : this.service.createHoliday(data)).subscribe({
      next: () => this.saved.emit(),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
