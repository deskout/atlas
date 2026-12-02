import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person, REGIONS, SENIORITIES } from '../../model/person';
import { PeopleService } from '../../service/people.service';

/** Diálogo para crear o editar una persona del equipo. */
@Component({
  selector: 'app-person-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './person-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class PersonFormComponent implements OnInit {
  person = input<Person | null>(null);
  saved = output<Person>();
  closed = output<void>();

  regions = REGIONS;

  name = signal('');
  email = signal('');
  role = signal('');
  seniority = signal('Mid');
  startDate = signal('');
  weeklyHours = signal(40);
  vacationDays = signal(22);
  region = signal('');
  city = signal('');
  oneOnOneDays = signal(14);
  active = signal(true);
  superior = signal(false);
  notes = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(private peopleService: PeopleService) {}

  ngOnInit(): void {
    const p = this.person();
    if (p) {
      this.name.set(p.name);
      this.email.set(p.email ?? '');
      this.role.set(p.role ?? '');
      this.seniority.set(p.seniority ?? '');
      this.startDate.set(p.startDate ?? '');
      this.weeklyHours.set(p.weeklyHours);
      this.vacationDays.set(p.vacationDays);
      this.region.set(p.region ?? '');
      this.city.set(p.city ?? '');
      this.oneOnOneDays.set(p.oneOnOneDays);
      this.active.set(p.active);
      this.superior.set(p.superior);
      this.notes.set(p.notes ?? '');
    }
  }

  /** Los niveles fijos, más el que ya tenga la persona si no es uno de ellos */
  seniorityOptions(): string[] {
    const current = this.seniority();
    return current && !SENIORITIES.includes(current) ? [...SENIORITIES, current] : SENIORITIES;
  }

  submit(): void {
    if (!this.name().trim() || this.submitting()) {
      return;
    }
    const data: Person = {
      name: this.name().trim(),
      email: this.email().trim() || null,
      role: this.role().trim() || null,
      seniority: this.seniority().trim() || null,
      startDate: this.startDate() || null,
      weeklyHours: Number(this.weeklyHours()),
      vacationDays: Number(this.vacationDays()),
      region: this.region().trim() || null,
      city: this.city().trim() || null,
      oneOnOneDays: Number(this.oneOnOneDays()),
      active: this.active(),
      superior: this.superior(),
      notes: this.notes(),
    };
    const existing = this.person();
    this.submitting.set(true);
    this.error.set('');
    const request = existing
      ? this.peopleService.update(existing.id!, data)
      : this.peopleService.create(data);
    request.subscribe({
      next: (p) => this.saved.emit(p),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
