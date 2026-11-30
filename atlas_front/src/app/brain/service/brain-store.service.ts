import { Injectable, computed, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Project } from '../../projects/model/project';
import { resolveLink } from '../markdown/markdown';
import { BrainNode, TreeItem, allFolders, allNotes, folderOf } from '../model/brain';
import { BrainService } from './brain.service';

const EXPANDED_KEY = 'atlas.brain.expanded';

export type TreeAction =
  | { kind: 'newNote'; folder: string }
  | { kind: 'newFolder'; folder: string }
  | { kind: 'rename'; item: TreeItem }
  | { kind: 'delete'; item: TreeItem };

/** Estado compartido de la pantalla del cerebro (árbol, carpetas abiertas, nota activa). */
@Injectable()
export class BrainStore {
  tree = signal<BrainNode[]>([]);
  projects = signal<Project[]>([]);
  loaded = signal(false);
  activePath = signal<string | null>(null);
  /** Carpeta resaltada un momento (al abrirla desde la búsqueda) */
  flash = signal<string | null>(null);
  expanded = signal<Set<string>>(this.restoreExpanded());

  /** Las acciones del árbol (nueva nota, renombrar…) las resuelve la página */
  actions = new Subject<TreeAction>();

  notes = computed(() => allNotes(this.tree()));
  folders = computed(() => allFolders(this.tree()));

  /** Para el autocompletado de [[: el nombre, o la ruta si hay varias notas que se llaman igual */
  titles = computed(() => {
    const count = new Map<string, number>();
    for (const n of this.notes()) {
      const key = n.name.toLowerCase();
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    return this.notes().map((n) =>
      count.get(n.name.toLowerCase())! > 1 ? n.path.replace(/\.md$/i, '') : n.name,
    );
  });

  constructor(private service: BrainService) {}

  reload(): void {
    this.service.tree().subscribe((tree) => {
      this.tree.set(tree);
      this.loaded.set(true);
    });
  }

  resolver(fromPath: string): (target: string) => string | null {
    const notes = this.notes();
    const folder = folderOf(fromPath);
    return (target) => resolveLink(target, notes, folder);
  }

  isExpanded(path: string): boolean {
    return this.expanded().has(path);
  }

  toggle(path: string): void {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (!next.delete(path)) {
        next.add(path);
      }
      return next;
    });
    this.persistExpanded();
  }

  /** Abre las carpetas que contienen una ruta (al abrir una nota desde un enlace o la búsqueda) */
  expandTo(path: string): void {
    const parts = path.split('/');
    const ancestors = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('/'));
    if (ancestors.every((a) => this.expanded().has(a))) {
      return;
    }
    this.expanded.update((set) => new Set([...set, ...ancestors]));
    this.persistExpanded();
  }

  private restoreExpanded(): Set<string> {
    try {
      return new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? '[]'));
    } catch {
      return new Set();
    }
  }

  private persistExpanded(): void {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...this.expanded()]));
    } catch {
      // sin almacenamiento: no se recuerdan las carpetas abiertas
    }
  }
}
