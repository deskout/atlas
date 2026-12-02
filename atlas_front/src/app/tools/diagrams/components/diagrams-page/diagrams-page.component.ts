import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../../@core/components/page-header/page-header.component';
import { SpotlightDirective } from '../../../../@core/directives/spotlight.directive';
import { DialogService } from '../../../../@core/services/dialog.service';
import { ToastService } from '../../../../@core/services/toast.service';
import { relativeDate } from '../../../../@core/utils/dates';
import { errorMessage } from '../../../../@core/utils/http-error';
import {
  NameDialogComponent,
  NameDialogConfig,
} from '../../../../brain/components/name-dialog/name-dialog.component';
import { Diagram, DiagramDoc, parseDoc } from '../../model/diagram';
import { DiagramsService } from '../../service/diagrams.service';
import { DiagramEditorComponent } from '../diagram-editor/diagram-editor.component';

type SaveState = 'saved' | 'pending' | 'saving' | 'error';

const SAVE_DELAY = 500;

/**
 * Diagramas: sin ?id, la lista; con ?id=N, el editor de ese diagrama. Se guarda solo, medio
 * segundo después del último cambio, y nunca dos guardados a la vez.
 */
@Component({
  selector: 'app-diagrams-page',
  imports: [
    RouterLink,
    IconComponent,
    PageHeaderComponent,
    SpotlightDirective,
    NameDialogComponent,
    DiagramEditorComponent,
  ],
  templateUrl: './diagrams-page.component.html',
  styleUrl: './diagrams-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class DiagramsPageComponent implements OnDestroy {
  /** ?id=3 */
  id = input<string>();

  private service = inject(DiagramsService);
  private dialogs = inject(DialogService);
  private toasts = inject(ToastService);
  private router = inject(Router);

  diagrams = signal<Diagram[] | null>(null);
  /** El diagrama abierto y su documento inicial */
  open = signal<{ diagram: Diagram; doc: DiagramDoc } | null>(null);
  saveState = signal<SaveState>('saved');
  dialog = signal<NameDialogConfig | null>(null);
  private afterDialog: (result: unknown) => void = () => {};

  private pending: DiagramDoc | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inFlight = false;
  /** El updatedAt del último guardado que se conoce (para no pisar cambios de otro sitio) */
  private version = '';

  relativeDate = relativeDate;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => (id ? this.load(id) : this.loadList()));
    });
  }

  ngOnDestroy(): void {
    this.flush();
  }

  private loadList(): void {
    this.flush();
    this.open.set(null);
    this.service.list().subscribe((list) => this.diagrams.set(list));
  }

  private load(id: number): void {
    this.flush();
    this.open.set(null);
    this.service.get(id).subscribe({
      next: (diagram) => {
        this.version = diagram.updatedAt;
        this.saveState.set('saved');
        this.open.set({ diagram, doc: parseDoc(diagram.content) });
      },
      error: () => this.router.navigate(['/herramientas/diagramas']),
    });
  }

  // ---------- Lista ----------

  newDiagram(): void {
    this.dialog.set({
      title: 'Nuevo diagrama',
      name: 'Diagrama sin título',
      folder: '',
      folders: null,
      acceptText: 'Crear',
      submit: (name) => this.service.create(name),
    });
    this.afterDialog = (created) =>
      this.router.navigate(['/herramientas/diagramas'], {
        queryParams: { id: (created as Diagram).id },
      });
  }

  rename(diagram: Diagram, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    // Lo pendiente se guarda antes, para que el renombrado parta de la última versión
    this.flush();
    this.dialog.set({
      title: 'Renombrar diagrama',
      name: diagram.name,
      folder: '',
      folders: null,
      acceptText: 'Renombrar',
      submit: (name) => this.service.update(diagram.id, name),
    });
    this.afterDialog = (result) => {
      const updated = result as Diagram;
      this.diagrams.update((list) => list?.map((d) => (d.id === updated.id ? updated : d)) ?? null);
      const open = this.open();
      if (open?.diagram.id === updated.id) {
        this.version = updated.updatedAt;
        this.open.set({ ...open, diagram: { ...open.diagram, name: updated.name } });
      }
    };
  }

  async remove(diagram: Diagram, event?: Event): Promise<void> {
    event?.preventDefault();
    event?.stopPropagation();
    const ok = await this.dialogs.confirm({
      title: 'Borrar diagrama',
      message: `«${diagram.name}» se borrará para siempre.`,
      acceptText: 'Borrar',
      danger: true,
    });
    if (!ok) {
      return;
    }
    clearTimeout(this.timer);
    this.pending = null;
    this.service.delete(diagram.id).subscribe({
      next: () => {
        this.toasts.success('Diagrama borrado.');
        if (this.open()) {
          this.router.navigate(['/herramientas/diagramas']);
        } else {
          this.diagrams.update((list) => list?.filter((d) => d.id !== diagram.id) ?? null);
        }
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }

  dialogDone(result: unknown): void {
    this.dialog.set(null);
    this.afterDialog(result);
  }

  // ---------- Guardado ----------

  onChanged(doc: DiagramDoc): void {
    this.pending = doc;
    if (this.saveState() !== 'saving') {
      this.saveState.set('pending');
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), SAVE_DELAY);
  }

  /** Guarda ya lo pendiente (al salir, al cambiar de diagrama, antes de renombrar) */
  private flush(): void {
    clearTimeout(this.timer);
    this.save();
  }

  private save(): void {
    const open = this.open();
    const doc = this.pending;
    if (!open || !doc || this.inFlight) {
      return;
    }
    this.pending = null;
    this.inFlight = true;
    this.saveState.set('saving');
    this.service
      .update(open.diagram.id, open.diagram.name, JSON.stringify(doc), this.version)
      .subscribe({
        next: (saved) => {
          this.inFlight = false;
          this.version = saved.updatedAt;
          if (this.pending) {
            this.save();
          } else {
            this.saveState.set('saved');
          }
        },
        error: (err) => {
          this.inFlight = false;
          this.saveState.set('error');
          this.toasts.error(errorMessage(err, 'No se ha podido guardar el diagrama.'));
        },
      });
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.pending || this.inFlight) {
      this.flush();
      event.preventDefault();
    }
  }
}
