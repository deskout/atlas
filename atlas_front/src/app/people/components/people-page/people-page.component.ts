import { ChangeDetectionStrategy, Component, OnInit, computed, effect, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { join } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person, PersonGroup, SENIORITIES, groupKey } from '../../model/person';
import { PeopleService } from '../../service/people.service';
import { GroupsDialogComponent } from '../groups-dialog/groups-dialog.component';
import { PersonFormComponent } from '../person-form/person-form.component';
import { PersonPanelComponent } from '../person-panel/person-panel.component';

type SortKey = 'name' | 'fileNumber' | 'role' | 'email' | 'oneOnOne' | 'location';

interface Column {
  key: SortKey;
  label: string;
  hint: string;
  num?: boolean;
}

const COLLATOR = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/**
 * Valor por el que se ordena cada columna en orden directo (de menor a mayor,
 * salvo las de DESCENDING). null = sin dato: va siempre al final, también en orden inverso.
 */
const SORT_VALUE: Record<SortKey, (p: Person) => string | number | null> = {
  name: (p) => p.name,
  // Letra y luego número: el código completo (siempre letra + 6 dígitos)
  fileNumber: (p) => p.fileNumber,
  email: (p) => p.email,
  // Lead, Senior, Mid, Junior; los niveles que no son de la lista, después
  role: (p) => {
    if (!p.seniority) {
      return null;
    }
    const i = SENIORITIES.indexOf(p.seniority);
    return i < 0 ? SENIORITIES.length : SENIORITIES.length - 1 - i;
  },
  // Primero a quien menos le queda (o más retraso lleva); los responsables y quien va sin 1:1, al final
  oneOnOne: (p) => (p.superior || !p.oneOnOne || p.oneOnOneDays === 0 ? null : -p.oneOnOne.daysOverdue),
  location: (p) => p.city || null,
};

/** Columnas cuyo orden directo es de mayor a menor */
const DESCENDING = new Set<SortKey>(['fileNumber']);

const TEAM_COLUMNS: Column[] = [
  { key: 'name', label: 'Nombre', hint: 'Alfabético' },
  { key: 'fileNumber', label: 'Expediente', hint: 'De mayor a menor' },
  { key: 'email', label: 'Email', hint: 'Alfabético' },
  { key: 'role', label: 'Rol', hint: 'Lead, Senior, Mid, Junior' },
  { key: 'oneOnOne', label: '1:1', hint: 'Primero a quien menos tiempo le queda' },
  { key: 'location', label: 'Ubicación', hint: 'Alfabético' },
];

/** Grupos informativos: solo datos de inventario */
const GROUP_COLUMNS: Column[] = [
  { key: 'name', label: 'Nombre', hint: 'Alfabético' },
  { key: 'fileNumber', label: 'Expediente', hint: 'De mayor a menor' },
  { key: 'email', label: 'Email', hint: 'Alfabético' },
  { key: 'role', label: 'Rol', hint: 'Lead, Senior, Mid, Junior' },
  { key: 'location', label: 'Ubicación', hint: 'Alfabético' },
];

function compareValues(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number' ? a - b : COLLATOR.compare(String(a), String(b));
}

@Component({
  selector: 'app-people-page',
  imports: [FormsModule, NgTemplateOutlet, GroupsDialogComponent, IconComponent, PageHeaderComponent, PersonFormComponent, PersonPanelComponent],
  templateUrl: './people-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeoplePageComponent implements OnInit {
  /** ?persona=ID (desde un recordatorio) abre su panel */
  persona = input<string>();

  people = signal<Person[]>([]);
  loaded = signal(false);
  groups = signal<PersonGroup[]>([]);
  /** Clave del grupo abierto ("c3" = Común 3, "3" = del espacio); null = Equipo (la página principal) */
  groupKey = signal<string | null>(null);
  group = computed(() => this.groups().find((g) => groupKey(g) === this.groupKey()) ?? null);
  isTeam = computed(() => this.groupKey() === null);
  commonGroups = computed(() => this.groups().filter((g) => g.common));
  localGroups = computed(() => this.groups().filter((g) => !g.common));
  key = groupKey;
  showGroups = signal(false);
  includeInactive = signal(false);
  search = signal('');
  /** undefined = cerrado, null = nueva, Person = editar */
  editing = signal<Person | null | undefined>(undefined);
  selected = signal<Person | null>(null);

  sortKey = signal<SortKey>('name');
  sortReverse = signal(false);

  columns = computed(() => (this.isTeam() ? TEAM_COLUMNS : GROUP_COLUMNS));

  /** Responsables: sin 1:1, mismas columnas que los grupos */
  bossColumns = GROUP_COLUMNS;

  join = join;

  /** Tabla principal: en el Equipo, sin los responsables (van en su propia tabla, debajo) */
  visible = computed(() => (this.isTeam() ? this.sorted().filter((p) => !p.superior) : this.sorted()));
  bosses = computed(() => (this.isTeam() ? this.sorted().filter((p) => p.superior) : []));

  private sorted = computed(() => {
    const q = this.search().trim().toLowerCase();
    const value = SORT_VALUE[this.sortKey()];
    const key = this.sortKey();
    const dir = (this.sortReverse() ? -1 : 1) * (DESCENDING.has(key) ? -1 : 1);
    return this.people()
      .filter((p) => !q || [p.name, p.fileNumber, p.role, p.email, p.city].some((v) => v?.toLowerCase().includes(q)))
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
    private route: ActivatedRoute,
    private router: Router,
  ) {
    effect(() => {
      const id = Number(this.persona());
      if (id) {
        untracked(() => this.openFromUrl(id));
      }
    });
  }

  /** Abre el panel y quita ?persona de la URL, para que el mismo enlace vuelva a abrirlo */
  private openFromUrl(id: number): void {
    this.router.navigate([], { queryParams: { persona: null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.peopleService.getById(id).subscribe({
      next: (p) => this.selected.set(p),
      error: (err) => this.toasts.error(errorMessage(err, 'La persona ya no existe.')),
    });
  }

  ngOnInit(): void {
    const grupo = this.route.snapshot.queryParamMap.get('grupo');
    if (grupo && /^c?[0-9]+$/.test(grupo)) {
      this.groupKey.set(grupo);
    }
    this.loadGroups();
    this.load();
  }

  loadGroups(): void {
    this.peopleService.getGroups().subscribe((groups) => {
      this.groups.set(groups);
      // El grupo de la URL ya no existe: vuelta al Equipo
      if (this.groupKey() !== null && !groups.some((g) => groupKey(g) === this.groupKey())) {
        this.selectGroup(null);
      }
    });
  }

  /** Cambia de página (Equipo o un grupo) y lo deja en la URL */
  selectGroup(key: string | null): void {
    if (key === this.groupKey()) {
      return;
    }
    this.groupKey.set(key);
    this.selected.set(null);
    this.people.set([]);
    this.loaded.set(false);
    if (!this.columns().some((c) => c.key === this.sortKey())) {
      this.sortKey.set('name');
      this.sortReverse.set(false);
    }
    this.router.navigate([], { queryParams: { grupo: key }, replaceUrl: true });
    this.load();
  }

  onGroupCreated(group: PersonGroup): void {
    this.showGroups.set(false);
    this.loadGroups();
    this.selectGroup(groupKey(group));
  }

  /** Un grupo marcado o desmarcado como Común cambia de id: si es el abierto, se sigue en él */
  onGroupMoved(e: { before: PersonGroup; after: PersonGroup }): void {
    if (groupKey(e.before) === this.groupKey()) {
      this.selectGroup(groupKey(e.after));
    }
  }

  load(): void {
    const key = this.groupKey();
    // El grupo sale de la clave: no hace falta esperar a tener la lista de grupos
    const group = key === null ? null : { id: Number(key.replace('c', '')), common: key.startsWith('c'), name: '' };
    this.peopleService.getAll(this.includeInactive(), group).subscribe((people) => {
      if (key !== this.groupKey()) {
        // Respuesta de una página que ya no se ve
        return;
      }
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
    // Puede haber cambiado de grupo: actualiza los recuentos
    this.loadGroups();
  }

  /** Copia un dato de la fila sin abrir el panel de la persona */
  async copy(value: string, label: string, event: Event): Promise<void> {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      this.toasts.success(`${label} copiado.`);
    } catch {
      this.toasts.error('No se ha podido copiar al portapapeles.');
    }
  }

  async remove(person: Person, event: Event): Promise<void> {
    event.stopPropagation();
    const ok = await this.dialogs.confirm({
      title: `¿Borrar a ${person.name}?`,
      message:
        person.groupId === null
          ? 'Se borran también sus ausencias, 1:1 y skills, y sus tareas quedan sin asignar. Si solo ha dejado el equipo, mejor márcala como inactiva.'
          : (person.common ? 'Es de un grupo Común: desaparece de todos los espacios. ' : 'Se borra su ficha. ') +
            'Si solo has dejado de tratar con ella, mejor márcala como inactiva.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.peopleService.delete(person).subscribe({
      next: () => {
        this.selected.set(null);
        this.load();
        this.loadGroups();
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }
}
