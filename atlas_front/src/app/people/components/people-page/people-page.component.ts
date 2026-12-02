import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtNumber, join } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person, SENIORITIES } from '../../model/person';
import { PeopleService } from '../../service/people.service';
import { PersonFormComponent } from '../person-form/person-form.component';
import { PersonPanelComponent } from '../person-panel/person-panel.component';

type SortKey = 'name' | 'role' | 'today' | 'doing' | 'hours' | 'vacation' | 'oneOnOne' | 'location';

interface Column {
  key: SortKey;
  label: string;
  hint: string;
  num?: boolean;
}

const COLLATOR = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/**
 * Valor por el que se ordena cada columna en orden directo (de menor a mayor).
 * null = sin dato: va siempre al final, también en orden inverso.
 */
const SORT_VALUE: Record<SortKey, (p: Person) => string | number | null> = {
  name: (p) => p.name,
  // Lead, Senior, Mid, Junior; los niveles que no son de la lista, después
  role: (p) => {
    if (!p.seniority) {
      return null;
    }
    const i = SENIORITIES.indexOf(p.seniority);
    return i < 0 ? SENIORITIES.length : SENIORITIES.length - 1 - i;
  },
  today: (p) => (p.availableToday ? 0 : 1),
  doing: (p) => -(p.doingCount ?? 0),
  hours: (p) => -p.weeklyHours,
  vacation: (p) => p.vacationUsed ?? 0,
  // Primero a quien menos le queda (o más retraso lleva); los superiores no tienen 1:1
  oneOnOne: (p) => (p.superior || !p.oneOnOne ? null : -p.oneOnOne.daysOverdue),
  location: (p) => join([p.city, p.region], ', ') || null,
};

function compareValues(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number' ? a - b : COLLATOR.compare(String(a), String(b));
}

@Component({
  selector: 'app-people-page',
  imports: [FormsModule, IconComponent, PageHeaderComponent, PersonFormComponent, PersonPanelComponent],
  templateUrl: './people-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeoplePageComponent implements OnInit {
  people = signal<Person[]>([]);
  loaded = signal(false);
  includeInactive = signal(false);
  search = signal('');
  /** undefined = cerrado, null = nueva, Person = editar */
  editing = signal<Person | null | undefined>(undefined);
  selected = signal<Person | null>(null);

  sortKey = signal<SortKey>('name');
  sortReverse = signal(false);

  readonly columns: Column[] = [
    { key: 'name', label: 'Nombre', hint: 'Alfabético' },
    { key: 'role', label: 'Rol', hint: 'Lead, Senior, Mid, Junior' },
    { key: 'today', label: 'Hoy', hint: 'Primero los disponibles' },
    { key: 'doing', label: 'En curso', hint: 'De más a menos tareas en curso', num: true },
    { key: 'hours', label: 'Jornada', hint: 'De más a menos horas', num: true },
    { key: 'vacation', label: 'Vacaciones', hint: 'De menos a más días gastados', num: true },
    { key: 'oneOnOne', label: '1:1', hint: 'Primero a quien menos tiempo le queda' },
    { key: 'location', label: 'Ubicación', hint: 'Alfabético' },
  ];

  fmtNumber = fmtNumber;
  join = join;

  visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    const value = SORT_VALUE[this.sortKey()];
    const dir = this.sortReverse() ? -1 : 1;
    return this.people()
      .filter((p) => !q || [p.name, p.role, p.email, p.city].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        if (va === null || vb === null) {
          // Sin dato, siempre al final
          if (va !== vb) {
            return va === null ? 1 : -1;
          }
        } else {
          const cmp = compareValues(va, vb);
          if (cmp !== 0) {
            return cmp * dir;
          }
        }
        // Empate: por nombre, siempre de la A a la Z
        return COLLATOR.compare(a.name, b.name);
      });
  });

  /** Primer clic en una columna: orden directo; los siguientes alternan con el inverso */
  sortBy(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortReverse.update((r) => !r);
    } else {
      this.sortKey.set(key);
      this.sortReverse.set(false);
    }
  }

  ariaSort(key: SortKey): string | null {
    if (this.sortKey() !== key) {
      return null;
    }
    // "ascending" = orden directo de la columna, aunque sea de mayor a menor
    return this.sortReverse() ? 'descending' : 'ascending';
  }

  constructor(
    private peopleService: PeopleService,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.peopleService.getAll(this.includeInactive()).subscribe((people) => {
      this.people.set(people);
      this.loaded.set(true);
      const sel = this.selected();
      if (sel) {
        this.selected.set(people.find((p) => p.id === sel.id) ?? null);
      }
    });
  }

  toggleInactive(value: boolean): void {
    this.includeInactive.set(value);
    this.load();
  }

  onSaved(): void {
    this.editing.set(undefined);
    this.toasts.success('Guardado.');
    this.load();
  }

  async remove(person: Person, event: Event): Promise<void> {
    event.stopPropagation();
    const ok = await this.dialogs.confirm({
      title: `¿Borrar a ${person.name}?`,
      message:
        'Se borran también sus ausencias, 1:1 y skills, y sus tareas quedan sin asignar. Si solo ha dejado el equipo, mejor márcala como inactiva.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.peopleService.delete(person.id!).subscribe({
      next: () => {
        this.selected.set(null);
        this.load();
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }
}
