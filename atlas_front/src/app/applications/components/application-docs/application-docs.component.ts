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
import { firstValueFrom } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { relativeDate } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import { MarkdownEditorComponent } from '../../../brain/components/markdown-editor/markdown-editor.component';
import { MarkdownViewComponent } from '../../../brain/components/markdown-view/markdown-view.component';
import { toggleTask } from '../../../brain/markdown/markdown';
import { exportDocsToPdf } from '../../export/docs-pdf';
import { ApplicationsService } from '../../service/applications.service';

type Mode = 'edit' | 'read' | 'split';
type SaveState = 'saved' | 'pending' | 'saving' | 'error';

interface TocItem {
  level: number;
  text: string;
  /** Posición entre los títulos h1-h3 de la vista */
  index: number;
}

const MODE_KEY = 'atlas.applications.docs.mode';
const SAVE_DELAY = 800;
const RETRY_DELAY = 4000;

/** Índice con los títulos (#, ##, ###) del Markdown, sin contar los de bloques de código */
function tableOfContents(content: string): TocItem[] {
  const items: TocItem[] = [];
  let fence: string | null = null;
  for (const line of content.split('\n')) {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) {
        fence = f[1][0];
      } else if (f[1][0] === fence) {
        fence = null;
      }
      continue;
    }
    if (fence) {
      continue;
    }
    const h = line.match(/^\s{0,3}(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (h) {
      const text = h[2].replace(/[*_`~]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
      items.push({ level: h[1].length, text, index: items.length });
    }
  }
  return items;
}

/**
 * Documentación de una aplicación: un Markdown largo con índice, lectura/edición y autoguardado.
 * Se carga y se guarda aparte de la ficha.
 */
@Component({
  selector: 'app-application-docs',
  imports: [IconComponent, MarkdownEditorComponent, MarkdownViewComponent],
  templateUrl: './application-docs.component.html',
  styleUrl: './application-docs.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class ApplicationDocsComponent implements OnDestroy {
  appId = input.required<number>();
  /** Para la portada del PDF */
  appCode = input('');
  appName = input('');
  /** Tras cada guardado: si queda algo escrito */
  saved$ = output<boolean>({ alias: 'saved' });

  loading = signal(true);
  loadError = signal('');
  content = signal('');
  updatedAt = signal<string | null>(null);
  saveState = signal<SaveState>('saved');

  mode = signal<Mode | null>(this.restoreMode());
  isWide = signal(this.matchWide());
  /** Sin modo elegido: se abre leyendo si hay algo escrito y editando si está vacía */
  effectiveMode = computed<Mode>(() => {
    const mode = this.mode() ?? (this.content().trim() ? 'read' : 'edit');
    return mode === 'split' && !this.isWide() ? 'edit' : mode;
  });

  toc = computed(() => tableOfContents(this.content()));
  noLinks = () => null;

  private now = signal(new Date());
  private clock = setInterval(() => this.now.set(new Date()), 30_000);
  editedAgo = computed(() => {
    const at = this.updatedAt();
    return at ? relativeDate(at, this.now()) : '';
  });

  private editor = viewChild<MarkdownEditorComponent>('editor');
  private view = viewChild<MarkdownViewComponent, ElementRef<HTMLElement>>('view', {
    read: ElementRef,
  });

  private saved = { id: 0, content: '' };
  private timer?: ReturnType<typeof setTimeout>;
  private inFlight: Promise<void> | null = null;
  private mediaQuery = window.matchMedia('(min-width: 1200px)');
  private onMediaChange = () => this.isWide.set(this.mediaQuery.matches);

  constructor(private service: ApplicationsService) {
    this.mediaQuery.addEventListener('change', this.onMediaChange);
    effect(() => {
      const id = this.appId();
      untracked(() => void this.load(id));
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.clock);
    this.mediaQuery.removeEventListener('change', this.onMediaChange);
    void this.persist();
  }

  // ---------- Carga ----------

  private async load(id: number): Promise<void> {
    // Lo pendiente de la aplicación anterior se guarda antes de cambiar
    await this.persist();
    this.loading.set(true);
    this.loadError.set('');
    this.service.getDocumentation(id).subscribe({
      next: (doc) => {
        if (id !== this.appId()) {
          return;
        }
        this.saved = { id, content: doc.content };
        this.content.set(doc.content);
        this.updatedAt.set(doc.updatedAt);
        this.saveState.set('saved');
        this.editor()?.replaceContent(doc.content);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  // ---------- Edición ----------

  onContentChange(content: string): void {
    this.content.set(content);
    if (content === this.saved.content) {
      clearTimeout(this.timer);
      if (this.saveState() === 'pending') {
        this.saveState.set('saved');
      }
    } else {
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

  insert(kind: 'bold' | 'italic' | 'heading' | 'list' | 'check' | 'code' | 'table'): void {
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
      case 'table':
        return editor?.insertTable(2, 3);
    }
  }

  /** Lleva la vista de lectura al título elegido del índice */
  goTo(item: TocItem): void {
    const headings = this.view()?.nativeElement.querySelectorAll('h1, h2, h3');
    headings?.[item.index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async exportPdf(): Promise<void> {
    // Lo pendiente se guarda antes, así el PDF y lo guardado coinciden
    await this.persist();
    await exportDocsToPdf(this.content(), {
      code: this.appCode(),
      name: this.appName(),
      updatedAt: this.updatedAt(),
    });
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
    const { id } = this.saved;
    const content = this.content();
    if (!id || content === this.saved.content) {
      return;
    }
    const isCurrent = () => this.saved.id === id;
    this.saveState.set('saving');
    this.inFlight = firstValueFrom(this.service.saveDocumentation(id, content))
      .then((doc) => {
        if (!isCurrent()) {
          return;
        }
        this.saved = { id, content };
        this.updatedAt.set(doc.updatedAt);
        this.saved$.emit(!!content.trim());
        if (this.content() === content) {
          this.saveState.set('saved');
        } else {
          this.schedule();
        }
      })
      .catch(() => {
        if (isCurrent()) {
          this.saveState.set('error');
          this.schedule(RETRY_DELAY);
        }
      })
      .finally(() => (this.inFlight = null));
    await this.inFlight;
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.content() !== this.saved.content) {
      void this.persist();
      event.preventDefault();
    }
  }

  private restoreMode(): Mode | null {
    try {
      const mode = localStorage.getItem(MODE_KEY);
      return mode === 'edit' || mode === 'read' || mode === 'split' ? mode : null;
    } catch {
      return null;
    }
  }

  private matchWide(): boolean {
    return window.matchMedia('(min-width: 1200px)').matches;
  }
}
