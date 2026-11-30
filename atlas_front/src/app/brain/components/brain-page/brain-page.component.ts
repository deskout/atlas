import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, of, switchMap } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { relativeDate } from '../../../@core/utils/dates';
import { errorMessage } from '../../../@core/utils/http-error';
import { ProjectStatus } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  BrainNode,
  BrainNote,
  COMMON,
  PROJECTS,
  SearchHit,
  TreeItem,
  findNode,
  fold,
  folderOf,
} from '../../model/brain';
import { BrainStore, TreeAction } from '../../service/brain-store.service';
import { BrainService } from '../../service/brain.service';
import { BrainNoteComponent } from '../brain-note/brain-note.component';
import { BrainTreeComponent } from '../brain-tree/brain-tree.component';
import { NameDialogComponent, NameDialogConfig } from '../name-dialog/name-dialog.component';

const STATUS_ORDER: Record<ProjectStatus, number> = { ACTIVE: 0, PAUSED: 1, CLOSED: 2 };

/**
 * Cerebro: el conocimiento común y el de cada proyecto. A la izquierda el árbol (Común,
 * una carpeta por proyecto y lo demás) y la búsqueda; a la derecha la nota abierta.
 */
@Component({
  selector: 'app-brain-page',
  imports: [
    FormsModule,
    RouterLink,
    IconComponent,
    PageHeaderComponent,
    BrainTreeComponent,
    BrainNoteComponent,
    NameDialogComponent,
  ],
  providers: [BrainStore],
  templateUrl: './brain-page.component.html',
  styleUrl: './brain-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrainPageComponent implements OnInit {
  /** ?nota=Común/Git.md */
  nota = input<string>();

  store = inject(BrainStore);
  private service = inject(BrainService);
  private projectsService = inject(ProjectsService);
  private dialogs = inject(DialogService);
  private toasts = inject(ToastService);
  private router = inject(Router);

  query = signal('');
  hits = signal<SearchHit[] | null>(null);
  dialog = signal<NameDialogConfig | null>(null);
  private afterDialog: (result: unknown) => void = () => {};
  private search$ = new Subject<string>();

  readonly COMMON = COMMON;
  readonly PROJECTS = PROJECTS;

  commonItems = computed<TreeItem[]>(() =>
    (findNode(this.store.tree(), COMMON)?.children ?? []).map((node) => ({ node })),
  );

  /** Una carpeta por proyecto (aunque aún no exista), luego las carpetas sin proyecto */
  projectItems = computed<TreeItem[]>(() => {
    const children = findNode(this.store.tree(), PROJECTS)?.children ?? [];
    const folders = new Map(
      children.filter((n) => n.type === 'FOLDER').map((n) => [n.name.toLowerCase(), n]),
    );
    const items: TreeItem[] = [];
    const projects = [...this.store.projects()].sort(
      (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.code.localeCompare(b.code),
    );
    for (const p of projects) {
      const existing = folders.get(p.code.toLowerCase());
      folders.delete(p.code.toLowerCase());
      // Los cerrados sin notas no hacen más que ocupar sitio
      if (p.status === 'CLOSED' && !existing?.children?.length) {
        continue;
      }
      const node: BrainNode = existing ?? {
        type: 'FOLDER',
        name: p.code,
        path: `${PROJECTS}/${p.code}`,
        children: [],
      };
      items.push({
        node,
        label: `${p.code} · ${p.name}`,
        project: p.code,
        virtual: !existing,
        muted: p.status === 'CLOSED',
      });
    }
    for (const orphan of folders.values()) {
      items.push({ node: orphan, muted: true });
    }
    for (const note of children.filter((n) => n.type === 'NOTE')) {
      items.push({ node: note });
    }
    return items;
  });

  /** Lo que haya en la raíz aparte de Común y Proyectos (p. ej. creado desde Obsidian) */
  otherItems = computed<TreeItem[]>(() =>
    this.store
      .tree()
      .filter((n) => n.path !== COMMON && n.path !== PROJECTS)
      .map((node) => ({ node })),
  );

  /**
   * Resultados de la búsqueda: los del servidor (carpetas y notas) más los proyectos cuyo
   * código o nombre coincide, aunque su carpeta aún no tenga notas.
   */
  results = computed<SearchHit[] | null>(() => {
    const hits = this.hits();
    if (!hits) {
      return null;
    }
    const q = fold(this.query().trim());
    const projects: SearchHit[] = this.projectItems()
      .filter((i) => i.project && fold(i.label ?? i.node.name).includes(q))
      .map((i) => ({ type: 'FOLDER', name: i.label!, path: i.node.path, snippet: '' }));
    const seen = new Set(projects.map((h) => h.path.toLowerCase()));
    const rest = hits
      .filter((h) => !(h.type === 'FOLDER' && seen.has(h.path.toLowerCase())))
      .map((h) => (h.type === 'FOLDER' ? { ...h, name: this.folderLabel(h.path, h.name) } : h));
    return [...projects, ...rest];
  });

  recent = computed(() =>
    [...this.store.notes()]
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
      .slice(0, 8),
  );

  relativeDate = relativeDate;
  folderOf = folderOf;

  constructor() {
    effect(() => this.store.activePath.set(this.nota() ?? null));

    this.search$
      .pipe(
        debounceTime(250),
        switchMap((q) => (q.trim().length < 2 ? of(null) : this.service.search(q.trim()))),
        takeUntilDestroyed(),
      )
      .subscribe((hits) => this.hits.set(hits));

    this.store.actions.pipe(takeUntilDestroyed()).subscribe((action) => this.onAction(action));
  }

  ngOnInit(): void {
    this.store.reload();
    this.projectsService.getAll().subscribe((projects) => this.store.projects.set(projects));
  }

  onQuery(q: string): void {
    this.query.set(q);
    this.search$.next(q);
  }

  clearQuery(): void {
    this.onQuery('');
  }

  /** Abre una carpeta de la búsqueda en el árbol y la resalta */
  openFolder(path: string): void {
    this.clearQuery();
    this.hits.set(null);
    this.store.expandTo(`${path}/x`);
    this.store.flash.set(path);
    setTimeout(() => {
      document
        .querySelector(`[data-folder="${CSS.escape(path)}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    setTimeout(() => this.store.flash.set(null), 1800);
  }

  back(): void {
    this.router.navigate(['/cerebro']);
  }

  // ---------- Acciones ----------

  newNote(folder?: string): void {
    const current = this.nota();
    const initial = folder ?? (current ? folderOf(current) : COMMON);
    this.openDialog(
      {
        title: 'Nueva nota',
        name: '',
        folder: initial,
        folders: this.folderOptions(initial),
        acceptText: 'Crear',
        submit: (name, f) => this.service.createNote(f, name),
      },
      (note) => {
        this.store.reload();
        this.router.navigate(['/cerebro'], { queryParams: { nota: (note as BrainNote).path } });
      },
    );
  }

  newFolder(parent: string): void {
    this.openDialog(
      {
        title: `Nueva carpeta en ${this.folderLabel(parent)}`,
        name: '',
        folder: parent,
        folders: null,
        acceptText: 'Crear',
        submit: (name) => this.service.createFolder(parent, name),
      },
      (path) => {
        this.store.expandTo(`${path}/x`);
        this.store.reload();
      },
    );
  }

  private onAction(action: TreeAction): void {
    switch (action.kind) {
      case 'newNote':
        return this.newNote(action.folder);
      case 'newFolder':
        return this.newFolder(action.folder);
      case 'rename':
        return void this.renameFolder(action.item);
      case 'delete':
        return void this.deleteFolder(action.item);
    }
  }

  private async renameFolder(item: TreeItem): Promise<void> {
    if (item.project) {
      const ok = await this.dialogs.confirm({
        title: `¿Renombrar la carpeta de ${item.project}?`,
        message:
          `Atlas busca las notas de un proyecto en ${PROJECTS}/${item.project}. Si le cambias el nombre ` +
          'o la mueves, sus notas no se pierden, pero dejan de verse bajo el proyecto. ' +
          'Para cambiar el código, edita el proyecto: la carpeta se renombra sola.',
        acceptText: 'Renombrar igualmente',
      });
      if (!ok) {
        return;
      }
    }
    const { path, name } = item.node;
    const parent = folderOf(path);
    // No se puede mover dentro de sí misma
    const folders = this.folderOptions(parent).filter(
      (f) => f !== path && !f.startsWith(path + '/'),
    );
    this.openDialog(
      {
        title: 'Renombrar o mover carpeta',
        name,
        folder: parent,
        folders,
        acceptText: 'Guardar',
        submit: (newName, folder) => this.service.move(path, folder, newName),
      },
      (newPath) => {
        this.store.reload();
        const open = this.nota();
        if (open?.startsWith(path + '/')) {
          const moved = (newPath as string) + open.slice(path.length);
          this.router.navigate(['/cerebro'], { queryParams: { nota: moved }, replaceUrl: true });
        }
      },
    );
  }

  private async deleteFolder(item: TreeItem): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar la carpeta «${item.node.name}»?`,
      message: 'Solo se puede borrar si está vacía.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.deleteFolder(item.node.path).subscribe({
        next: () => this.store.reload(),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }

  // ---------- Diálogo ----------

  private openDialog(config: NameDialogConfig, after: (result: unknown) => void): void {
    this.afterDialog = after;
    this.dialog.set(config);
  }

  onDialogDone(result: unknown): void {
    this.dialog.set(null);
    this.afterDialog(result);
  }

  /** Todas las carpetas, más la elegida aunque aún no exista (proyecto sin carpeta) */
  private folderOptions(selected: string): string[] {
    const projectFolders = this.projectItems()
      .filter((i) => i.virtual)
      .map((i) => i.node.path);
    const folders = [...new Set([...this.store.folders(), ...projectFolders])].sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
    return folders.includes(selected) ? folders : [selected, ...folders];
  }

  /** "Nueva nota" desde la cabecera de Proyectos: en el primer proyecto de la lista */
  newProjectNote(): void {
    this.newNote(this.projectItems().find((i) => i.project)?.node.path ?? PROJECTS);
  }

  private folderLabel(path: string, fallback = path || 'la raíz'): string {
    const [first, second, ...rest] = path.split('/');
    if (first === PROJECTS && second && !rest.length) {
      const project = this.store
        .projects()
        .find((p) => p.code.toLowerCase() === second.toLowerCase());
      return project ? `${project.code} · ${project.name}` : fallback;
    }
    return fallback;
  }
}
