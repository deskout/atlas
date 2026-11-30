import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtNumber, join } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../model/person';
import { PeopleService } from '../../service/people.service';
import { PersonFormComponent } from '../person-form/person-form.component';
import { PersonPanelComponent } from '../person-panel/person-panel.component';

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

  fmtNumber = fmtNumber;
  join = join;

  visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.people().filter(
      (p) => !q || [p.name, p.role, p.email, p.city].some((v) => v?.toLowerCase().includes(q)),
    );
  });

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
