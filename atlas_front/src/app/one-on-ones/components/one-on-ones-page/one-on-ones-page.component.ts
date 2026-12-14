import { ChangeDetectionStrategy, Component, OnInit, computed, effect, input, signal, untracked } from '@angular/core';
import { RemindersService } from '../../../reminders/service/reminders.service';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtDate } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { ASSESSMENT, MOODS, OneOnOne, PersonOneOnOnes } from '../../model/one-on-one';
import { OneOnOnesService } from '../../service/one-on-ones.service';
import { OneOnOneFormComponent } from '../one-on-one-form/one-on-one-form.component';

@Component({
  selector: 'app-one-on-ones-page',
  imports: [IconComponent, PageHeaderComponent, OneOnOneFormComponent],
  templateUrl: './one-on-ones-page.component.html',
  styleUrl: './one-on-ones-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OneOnOnesPageComponent implements OnInit {
  /** ?persona=ID para abrir directamente a alguien */
  persona = input<string>();
  /** ?uno=ID (desde un recordatorio, junto con ?persona) abre esa entrada */
  uno = input<string>();

  people = signal<PersonOneOnOnes[]>([]);
  selectedPerson = signal<number | null>(null);
  history = signal<OneOnOne[]>([]);
  selectedItem = signal<number | null>(null);
  editing = signal<OneOnOne | null | undefined>(undefined);

  assessmentFields = ASSESSMENT;
  moods = MOODS;
  fmtDate = fmtDate;

  current = computed(
    () => this.history().find((o) => o.id === this.selectedItem()) ?? this.history().at(0) ?? null,
  );
  personName = computed(
    () => this.people().find((p) => p.personId === this.selectedPerson())?.name ?? '',
  );

  constructor(
    private service: OneOnOnesService,
    private dialogs: DialogService,
    private toasts: ToastService,
    private reminders: RemindersService,
  ) {
    // Con la página ya abierta, un enlace nuevo (recordatorio, ficha de persona) cambia de persona
    effect(() => {
      const persona = Number(this.persona());
      const uno = Number(this.uno());
      untracked(() => {
        if (!persona || !this.people().length) {
          return;
        }
        if (uno) {
          this.selectedItem.set(uno);
        }
        this.selectPerson(persona);
      });
    });
  }

  ngOnInit(): void {
    const fromUrl = Number(this.persona());
    const uno = Number(this.uno());
    if (uno) {
      this.selectedItem.set(uno);
    }
    this.loadPeople(fromUrl || null);
  }

  /** Recordatorio enlazado a esta entrada */
  remind(o: OneOnOne): void {
    const kind = o.evaluation ? 'Evaluación de' : '1:1 con';
    this.reminders.openNew({ oneOnOneId: o.id, linkLabel: `${kind} ${o.personName} · ${fmtDate(o.day)}` });
  }

  loadPeople(select: number | null = this.selectedPerson()): void {
    this.service.status().subscribe((people) => {
      this.people.set(people);
      const id = select && people.some((p) => p.personId === select) ? select : people[0]?.personId;
      if (id) {
        this.selectPerson(id);
      }
    });
  }

  selectPerson(id: number): void {
    this.selectedPerson.set(id);
    this.service.getByPerson(id).subscribe((h) => {
      this.history.set(h);
      if (!h.some((o) => o.id === this.selectedItem())) {
        this.selectedItem.set(h[0]?.id ?? null);
      }
    });
  }

  statusClass(p: PersonOneOnOnes): string {
    if (p.status.pending) {
      return 'danger';
    }
    return p.status.label === 'Esta semana' ? 'warn' : 'ok';
  }

  firstLine(text: string): string {
    return text.split('\n')[0];
  }

  onSaved(item: OneOnOne): void {
    this.editing.set(undefined);
    this.selectedItem.set(item.id!);
    this.toasts.success('1:1 guardado.');
    this.loadPeople(item.personId);
  }

  async remove(item: OneOnOne): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: '¿Borrar este 1:1?',
      message: `Del ${fmtDate(item.day)}. No se puede deshacer.`,
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(item.id!).subscribe({
        next: () => this.loadPeople(),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
