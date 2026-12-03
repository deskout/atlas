import { ChangeDetectionStrategy, Component, OnInit, computed, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { FILE_NUMBER_PATTERN, Person, PersonGroup, REGIONS, SENIORITIES, groupKey } from '../../model/person';
import { PeopleService } from '../../service/people.service';

/**
 * Diálogo para crear o editar una persona del equipo o de un grupo informativo.
 * Con readonly, su ficha de solo lectura (se puede seleccionar y copiar, pero no guardar).
 */
@Component({
  selector: 'app-person-form',
  imports: [FormsModule, IconComponent, NgTemplateOutlet],
  templateUrl: './person-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class PersonFormComponent implements OnInit {
  person = input<Person | null>(null);
  groups = input<PersonGroup[]>([]);
  /** Clave del grupo de las personas nuevas (null = Equipo) */
  defaultGroupKey = input<string | null>(null);
  readonly = input(false);
  saved = output<Person>();
  closed = output<void>();

  regions = REGIONS;

  name = signal('');
  fileNumber = signal('');
  /** Clave del grupo ("c3" = Común 3, "3" = del espacio); null = Equipo */
  groupKey = signal<string | null>(null);
  isTeam = computed(() => this.groupKey() === null);
  isCommon = computed(() => this.groupKey()?.startsWith('c') ?? false);
  commonGroups = computed(() => this.groups().filter((g) => g.common));
  localGroups = computed(() => this.groups().filter((g) => !g.common));
  key = groupKey;
  /** Aviso si al guardar cambia de ámbito (espacio ↔ parte común): se borra en uno y se crea en el otro */
  moveWarning = computed(() => {
    const p = this.person();
    if (!p || p.common === this.isCommon()) {
      return '';
    }
    if (p.common) {
      return 'Pasa a este espacio y desaparece de todos los demás.';
    }
    return p.groupId === null
      ? 'Pasa a la parte común y se borra de este espacio con todo su historial: ausencias, 1:1 y skills (sus tareas quedan sin asignar).'
      : 'Pasa a la parte común y se borra de este espacio. Si tuviera algo asociado aquí (de cuando era del Equipo), se pierde.';
  });
  fileNumberInvalid = computed(() => {
    const v = this.fileNumber().trim();
    return v !== '' && !FILE_NUMBER_PATTERN.test(v);
  });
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

  constructor(
    private peopleService: PeopleService,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  async copy(value: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.toasts.success(`${label} copiado.`);
    } catch {
      this.toasts.error('No se ha podido copiar al portapapeles.');
    }
  }

  ngOnInit(): void {
    const p = this.person();
    this.groupKey.set(p ? (p.groupId === null ? null : groupKey({ id: p.groupId, common: p.common })) : this.defaultGroupKey());
    if (p) {
      this.name.set(p.name);
      this.fileNumber.set(p.fileNumber ?? '');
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

  async submit(): Promise<void> {
    if (this.readonly() || !this.name().trim() || this.fileNumberInvalid() || this.submitting()) {
      return;
    }
    const warning = this.moveWarning();
    if (warning) {
      const ok = await this.dialogs.confirm({
        title: `¿Mover a ${this.name().trim()}?`,
        message: warning,
        acceptText: 'Mover',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    const key = this.groupKey();
    const data: Person = {
      name: this.name().trim(),
      fileNumber: this.fileNumber().trim().toUpperCase() || null,
      groupId: key === null ? null : Number(key.replace('c', '')),
      common: this.isCommon(),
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
      // Fuera del equipo no hay superiores
      superior: this.isTeam() && this.superior(),
      notes: this.notes(),
    };
    const existing = this.person();
    this.submitting.set(true);
    this.error.set('');
    const request = existing
      ? this.peopleService.update(existing, data)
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
