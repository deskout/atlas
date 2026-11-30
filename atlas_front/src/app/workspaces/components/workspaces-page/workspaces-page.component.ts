import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  effect,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { relativeDate } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import {
  NameDialogComponent,
  NameDialogConfig,
} from '../../../brain/components/name-dialog/name-dialog.component';
import { Workspace } from '../../model/workspace';
import { WorkspacesService } from '../../service/workspaces.service';

/** Gestión de espacios de trabajo: crear, abrir, renombrar, exportar, importar y borrar. */
@Component({
  selector: 'app-workspaces-page',
  imports: [IconComponent, PageHeaderComponent, NameDialogComponent],
  templateUrl: './workspaces-page.component.html',
  styleUrl: './workspaces-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspacesPageComponent implements OnInit {
  /** ?nuevo=1 abre directamente el diálogo de espacio nuevo */
  nuevo = input<string>();

  dialog = signal<NameDialogConfig | null>(null);
  importing = signal(false);
  relativeDate = relativeDate;
  private afterDialog: (result: unknown) => void = () => {};

  constructor(
    public workspaces: WorkspacesService,
    private dialogs: DialogService,
    private toasts: ToastService,
    private router: Router,
  ) {
    effect(() => {
      if (this.nuevo()) {
        untracked(() => {
          this.create();
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        });
      }
    });
  }

  ngOnInit(): void {
    this.workspaces.refresh();
  }

  create(): void {
    this.afterDialog = (created) => void this.offerOpen(created as Workspace, 'creado');
    this.dialog.set({
      title: 'Nuevo espacio',
      name: '',
      folder: '',
      folders: null,
      acceptText: 'Crear',
      submit: (name) => this.workspaces.create(name),
    });
  }

  rename(w: Workspace): void {
    this.afterDialog = () => this.toasts.success('Espacio renombrado.');
    this.dialog.set({
      title: 'Renombrar espacio',
      name: w.name,
      folder: '',
      folders: null,
      acceptText: 'Guardar',
      submit: (name) => this.workspaces.rename(w.id, name),
    });
  }

  onDialogDone(result: unknown): void {
    this.dialog.set(null);
    this.afterDialog(result);
  }

  open(w: Workspace): void {
    this.workspaces.open(w.id);
  }

  async remove(w: Workspace): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar el espacio «${w.name}»?`,
      message:
        'Se borra su base de datos (personas, proyectos, tareas…) y sus notas van a la papelera ' +
        'del cerebro. Si quieres guardarlo, expórtalo antes. Esto no se puede deshacer.',
      acceptText: 'Borrar espacio',
      danger: true,
    });
    if (ok) {
      this.workspaces.delete(w.id).subscribe({
        next: () => this.toasts.success(`Espacio «${w.name}» borrado.`),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }

  onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.importing.set(true);
    this.workspaces.import(file).subscribe({
      next: (w) => {
        this.importing.set(false);
        void this.offerOpen(w, 'importado');
      },
      error: (err) => {
        this.importing.set(false);
        this.toasts.error(errorMessage(err, 'No se ha podido importar el espacio.'));
      },
    });
  }

  private async offerOpen(w: Workspace, what: string): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `Espacio «${w.name}» ${what}`,
      message: '¿Quieres abrirlo ahora? Atlas se recargará con sus datos.',
      acceptText: 'Abrir',
      cancelText: 'Ahora no',
    });
    if (ok) {
      this.workspaces.open(w.id);
    }
  }
}
