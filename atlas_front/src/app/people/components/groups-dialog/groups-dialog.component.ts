import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { PersonGroup, groupKey } from '../../model/person';
import { PeopleService } from '../../service/people.service';

interface Draft {
  name: string;
  common: boolean;
}

/**
 * Crear, renombrar, marcar como Común y borrar los grupos informativos de Personas.
 * El Equipo es fijo. Los grupos Comunes (y sus personas) los ven todos los espacios.
 */
@Component({
  selector: 'app-groups-dialog',
  imports: [FormsModule, IconComponent],
  templateUrl: './groups-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class GroupsDialogComponent {
  groups = input.required<PersonGroup[]>();
  /** Algo ha cambiado: hay que recargar los grupos */
  changed = output<void>();
  /** Grupo recién creado, para ir a él */
  created = output<PersonGroup>();
  /** Grupo que se ha movido (Común ↔ espacio) y cambia de id: before → after */
  moved = output<{ before: PersonGroup; after: PersonGroup }>();
  closed = output<void>();

  newName = signal('');
  newCommon = signal(false);
  /** Cambios sin guardar, por clave de grupo */
  drafts = signal<Record<string, Draft>>({});
  busy = signal(false);
  error = signal('');

  key = groupKey;

  constructor(
    private peopleService: PeopleService,
    private dialogs: DialogService,
  ) {}

  draft(g: PersonGroup): Draft {
    return this.drafts()[groupKey(g)] ?? { name: g.name, common: g.common };
  }

  edit(g: PersonGroup, change: Partial<Draft>): void {
    this.drafts.update((d) => ({ ...d, [groupKey(g)]: { ...this.draft(g), ...change } }));
  }

  isDirty(g: PersonGroup): boolean {
    const d = this.draft(g);
    return d.name.trim() !== '' && (d.name.trim() !== g.name || d.common !== g.common);
  }

  add(): void {
    const name = this.newName().trim();
    if (!name || this.busy()) {
      return;
    }
    this.run(this.peopleService.createGroup(name, this.newCommon()), (g) => {
      this.newName.set('');
      this.newCommon.set(false);
      this.created.emit(g);
    });
  }

  async save(g: PersonGroup): Promise<void> {
    if (!this.isDirty(g) || this.busy()) {
      return;
    }
    const d = this.draft(g);
    if (d.common !== g.common && g.peopleCount) {
      const n = g.peopleCount === 1 ? 'su persona' : `sus ${g.peopleCount} personas`;
      const ok = await this.dialogs.confirm({
        title: d.common ? `¿Hacer Común ${g.name}?` : `¿Dejar de hacer Común ${g.name}?`,
        message: d.common
          ? `El grupo y ${n} pasan a la parte común y se borran de este espacio. Si alguna tuviera algo asociado aquí (ausencias, 1:1, skills o tareas de cuando era del Equipo), se pierde.`
          : `El grupo y ${n} pasan a este espacio y desaparecen de todos los demás espacios.`,
        acceptText: 'Mover',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    this.run(this.peopleService.updateGroup(g, d.name.trim(), d.common), (after) => {
      this.drafts.update((all) => {
        const { [groupKey(g)]: _, ...rest } = all;
        return rest;
      });
      if (after.common !== g.common) {
        this.moved.emit({ before: g, after });
      }
    });
  }

  async remove(g: PersonGroup): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar el grupo ${g.name}?`,
      message: g.common
        ? 'Es Común: desaparece de todos los espacios. Solo se puede borrar un grupo vacío.'
        : 'Solo se puede borrar un grupo vacío.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.run(this.peopleService.deleteGroup(g), () => {});
    }
  }

  private run<T>(request: Observable<T>, done: (value: T) => void): void {
    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: (value) => {
        this.busy.set(false);
        done(value);
        this.changed.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
