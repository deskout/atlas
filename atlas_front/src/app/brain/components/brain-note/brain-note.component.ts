import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { relativeDate } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import { toggleTask } from '../../markdown/markdown';
import { BrainNote, PROJECTS, folderOf } from '../../model/brain';
import { BrainStore } from '../../service/brain-store.service';
import { BrainService } from '../../service/brain.service';
import { MarkdownEditorComponent } from '../markdown-editor/markdown-editor.component';
import { MarkdownViewComponent } from '../markdown-view/markdown-view.component';
import { NameDialogComponent, NameDialogConfig } from '../name-dialog/name-dialog.component';

type Mode = 'edit' | 'read' | 'split';
type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'conflict';

const MODE_KEY = 'atlas.brain.mode';
const SAVE_DELAY = 800;
const RETRY_DELAY = 4000;

/**
 * Una nota abierta: título (renombra el fichero), editor y/o lectura, y autoguardado.
 * Si el fichero cambia por fuera (Obsidian), no se pisa: se avisa y se elige qué hacer.
 */
@Component({
  selector: 'app-brain-note',
  imports: [
    FormsModule,
    IconComponent,
    MarkdownEditorComponent,
    MarkdownViewComponent,
    NameDialogComponent,
  ],
  templateUrl: './brain-note.component.html',
  styleUrl: './brain-note.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class BrainNoteComponent implements OnDestroy {
  path = input.required<string>();
  /** Volver a la lista (pantallas estrechas) */
  back = output<void>();

  note = signal<BrainNote | null>(null);
  loading = signal(true);
  notFound = signal(false);
  content = signal('');
  title = signal('');
  saveState = signal<SaveState>('saved');
  moveDialog = signal<NameDialogConfig | null>(null);

  /** Selector de tamaño de tabla: abierto y celda bajo el ratón (filas de datos × columnas) */
  tablePicker = signal(false);
  tableSize = signal({ rows: 2, cols: 3 });
  readonly pickerRows = [1, 2, 3, 4, 5, 6, 7, 8];
  readonly pickerCols = [1, 2, 3, 4, 5, 6, 7, 8];

  mode = signal<Mode>(this.restoreMode());
  isWide = signal(this.matchWide());
  effectiveMode = computed<Mode>(() =>
    this.mode() === 'split' && !this.isWide() ? 'edit' : this.mode(),
  );

  /** "Proyectos/API/Sub" → ["Proyectos", "API · Nombre", "Sub"] */
  breadcrumbs = computed(() => {
    const parts = folderOf(this.path()).split('/').filter(Boolean);
    return parts.map((part, i) => {
      if (i === 1 && parts[0] === PROJECTS) {
        const project = this.store.projects().find((p) => p.code === part);
        return project ? `${project.code} · ${project.name}` : part;
      }
      return part;
    });
  });

  resolve = computed(() => this.store.resolver(this.path()));

  private now = signal(new Date());
  private clock = setInterval(() => this.now.set(new Date()), 30_000);
  editedAgo = computed(() => {
    const note = this.note();
    return note ? relativeDate(note.updatedAt, this.now()) : '';
  });

  private editor = viewChild<MarkdownEditorComponent>('editor');
  private titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  /** Lo que hay en disco según el último guardado o carga */
  private saved = { path: '', content: '', version: 0 };
  private timer?: ReturnType<typeof setTimeout>;
  private inFlight: Promise<void> | null = null;
  private mediaQuery = window.matchMedia('(min-width: 1200px)');
  private onMediaChange = () => this.isWide.set(this.mediaQuery.matches);

  constructor(
    public store: BrainStore,
    private service: BrainService,
    private dialogs: DialogService,
    private toasts: ToastService,
    private router: Router,
  ) {
    this.mediaQuery.addEventListener('change', this.onMediaChange);
    effect(() => {
      const path = this.path();
      untracked(() => this.load(path));
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.clock);
    this.mediaQuery.removeEventListener('change', this.onMediaChange);
    void this.persist();
  }

  // ---------- Carga ----------

  private async load(path: string): Promise<void> {
    // Lo pendiente de la nota anterior se guarda antes de cambiar
    await this.persist();
    this.loading.set(true);
    this.notFound.set(false);
    this.service.get(path).subscribe({
      next: (note) => {
        if (path !== this.path()) {
          return;
        }
        this.apply(note);
        this.loading.set(false);
        this.store.expandTo(path);
      },
      error: (err: HttpErrorResponse) => {
        this.note.set(null);
        this.loading.set(false);
        this.notFound.set(err.status === 404);
      },
    });
  }

  private apply(note: BrainNote): void {
    this.note.set(note);
    this.title.set(note.name);
    this.content.set(note.content);
    this.saved = { path: note.path, content: note.content, version: note.version };
    this.saveState.set('saved');
    this.editor()?.replaceContent(note.content);
  }

  // ---------- Edición ----------

  onContentChange(content: string): void {
    this.content.set(content);
    if (content === this.saved.content && this.saveState() === 'pending') {
      // Deshecho hasta lo guardado (o el editor se ha puesto al día al cargar): nada que guardar
      clearTimeout(this.timer);
      this.saveState.set('saved');
    } else if (this.saveState() !== 'conflict') {
      this.saveState.set('pending');
      this.schedule();
    }
  }

  onTaskToggle(index: number): void {
    const next = toggleTask(this.content(), index);
    this.editor()?.replaceContent(next);
    this.onContentChange(next);
  }

  setMode(mode: Mode): void {
    this.mode.set(mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // sin almacenamiento: no se recuerda el modo
    }
  }

  insert(kind: 'bold' | 'italic' | 'heading' | 'list' | 'check' | 'link' | 'code'): void {
    const editor = this.editor();
    switch (kind) {
      case 'bold':
        return editor?.wrap('**');
      case 'italic':
        return editor?.wrap('*');
      case 'code':
        return editor?.wrap('`', '`', 'código');
      case 'heading':
        return editor?.toggleLinePrefix('## ');
      case 'list':
        return editor?.toggleLinePrefix('- ');
      case 'check':
        return editor?.toggleLinePrefix('- [ ] ');
      case 'link':
        return editor?.insertWikilink();
    }
  }

  toggleTablePicker(): void {
    this.tableSize.set({ rows: 2, cols: 3 });
    this.tablePicker.update((open) => !open);
  }

  insertTable(rows: number, cols: number): void {
    this.tablePicker.set(false);
    this.editor()?.insertTable(rows, cols);
  }

  // ---------- Guardado ----------

  private schedule(delay = SAVE_DELAY): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.persist(), delay);
  }

  /** Guarda lo pendiente (si lo hay). Nunca lanza: los errores se ven en el estado. */
  private async persist(): Promise<void> {
    clearTimeout(this.timer);
    if (this.inFlight) {
      await this.inFlight;
    }
    const { path, version } = this.saved;
    const content = this.content();
    if (!path || content === this.saved.content || this.saveState() === 'conflict') {
      return;
    }
    const isCurrent = () => this.note()?.path === path;
    if (isCurrent()) {
      this.saveState.set('saving');
    }
    this.inFlight = firstValueFrom(this.service.save(path, content, version))
      .then((note) => {
        if (this.saved.path !== path) {
          return;
        }
        this.saved = { path, content, version: note.version };
        this.note.update((n) =>
          n ? { ...n, version: note.version, updatedAt: note.updatedAt } : n,
        );
        if (this.content() === content) {
          this.saveState.set('saved');
        } else {
          this.schedule();
        }
      })
      .catch((err: HttpErrorResponse) => {
        if (this.saved.path !== path) {
          this.toasts.error(errorMessage(err, 'No se ha podido guardar la nota anterior.'));
          return;
        }
        if (err.status === 409) {
          this.saveState.set('conflict');
        } else {
          this.saveState.set('error');
          this.schedule(RETRY_DELAY);
        }
      })
      .finally(() => (this.inFlight = null));
    await this.inFlight;
  }

  /** Conflicto: descartar lo mío y cargar lo que hay en disco */
  reloadFromDisk(): void {
    this.service.get(this.path()).subscribe((note) => this.apply(note));
  }

  /** Conflicto: quedarme con lo mío y pisar lo de disco */
  async keepMine(): Promise<void> {
    const disk = await firstValueFrom(this.service.get(this.path()));
    this.saved = { path: disk.path, content: disk.content, version: disk.version };
    this.saveState.set('pending');
    await this.persist();
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.content() !== this.saved.content) {
      void this.persist();
      event.preventDefault();
    }
  }

  // ---------- Renombrar, mover, borrar ----------

  async commitTitle(): Promise<void> {
    const name = this.title().trim();
    const note = this.note();
    if (!note || name === note.name) {
      return;
    }
    if (!name) {
      this.title.set(note.name);
      return;
    }
    await this.persist();
    this.service.move(note.path, folderOf(note.path), name).subscribe({
      next: (path) => this.moved(path),
      error: (err) => {
        this.toasts.error(errorMessage(err));
        this.title.set(note.name);
      },
    });
  }

  onTitleEscape(): void {
    this.title.set(this.note()?.name ?? '');
    this.titleInput()?.nativeElement.blur();
  }

  openMove(): void {
    const note = this.note();
    if (!note) {
      return;
    }
    this.moveDialog.set({
      title: 'Mover nota',
      name: note.name,
      folder: folderOf(note.path),
      folders: this.store.folders(),
      acceptText: 'Mover',
      submit: (name, folder) => this.service.move(note.path, folder, name),
    });
  }

  async onMoved(path: unknown): Promise<void> {
    this.moveDialog.set(null);
    this.moved(path as string);
  }

  private moved(path: string): void {
    // El fichero ya está en su sitio nuevo: se sigue guardando ahí
    this.saved.path = path;
    this.note.update((n) => (n ? { ...n, path } : n));
    this.store.reload();
    this.router.navigate(['/cerebro'], { queryParams: { nota: path }, replaceUrl: true });
  }

  async remove(): Promise<void> {
    const note = this.note();
    if (!note) {
      return;
    }
    const ok = await this.dialogs.confirm({
      title: `¿Borrar «${note.name}»?`,
      message: 'Va a la papelera del cerebro (la carpeta .trash, la misma que usa Obsidian).',
      acceptText: 'Borrar',
      danger: true,
    });
    if (!ok) {
      return;
    }
    await this.persist();
    this.service.deleteNote(note.path).subscribe({
      next: () => {
        this.saved = { path: '', content: '', version: 0 };
        this.toasts.success('Nota borrada.');
        this.store.reload();
        this.router.navigate(['/cerebro']);
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }

  // ---------- Enlaces ----------

  openPath(path: string): void {
    this.router.navigate(['/cerebro'], { queryParams: { nota: path } });
  }

  /** Cmd/Ctrl + clic en el editor: abre la nota o la crea si no existe */
  openTarget(target: string): void {
    const path = this.resolve()(target);
    if (path) {
      this.openPath(path);
    } else {
      this.createMissing(target);
    }
  }

  /** Como en Obsidian: un enlace a una nota que no existe la crea (en la carpeta de esta) */
  async createMissing(target: string): Promise<void> {
    const name = target.split('#')[0].split('/').pop()!.trim();
    const ok = await this.dialogs.confirm({
      title: `¿Crear «${name}»?`,
      message: `Todavía no existe. Se crea en ${folderOf(this.path()) || 'la raíz'}.`,
      acceptText: 'Crear nota',
    });
    if (!ok) {
      return;
    }
    await this.persist();
    this.service.createNote(folderOf(this.path()), name).subscribe({
      next: (note) => {
        this.store.reload();
        this.openPath(note.path);
      },
      error: (err) => this.toasts.error(errorMessage(err)),
    });
  }

  // ---------- Preferencias ----------

  private restoreMode(): Mode {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === 'edit' || saved === 'read' || saved === 'split') {
        return saved;
      }
    } catch {
      // sin almacenamiento
    }
    return this.matchWide() ? 'split' : 'edit';
  }

  private matchWide(): boolean {
    return window.matchMedia('(min-width: 1200px)').matches;
  }
}
