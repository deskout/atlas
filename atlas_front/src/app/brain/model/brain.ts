export type BrainNodeType = 'FOLDER' | 'NOTE';

/** Carpeta o nota. La ruta es relativa a la raíz del cerebro: "Proyectos/API/Despliegue.md" */
export interface BrainNode {
  type: BrainNodeType;
  name: string;
  path: string;
  updatedAt?: string;
  children?: BrainNode[];
}

export interface BrainNote {
  name: string;
  path: string;
  content: string;
  /** Fecha de modificación del fichero (ms): si cambia por fuera, no se pisa al guardar */
  version: number;
  updatedAt: string;
}

export interface SearchHit {
  type: BrainNodeType;
  name: string;
  path: string;
  snippet: string;
}

/** Fila del árbol: un nodo del disco con lo que necesita la vista */
export interface TreeItem {
  node: BrainNode;
  /** Texto a mostrar si no es el nombre (p. ej. "API · Portal de clientes") */
  label?: string;
  /** Código del proyecto si es su carpeta (Proyectos/<código>) */
  project?: string;
  /** Carpeta de un proyecto que aún no existe en disco: no se puede renombrar ni borrar */
  virtual?: boolean;
  /** Proyecto cerrado o carpeta sin proyecto */
  muted?: boolean;
}

export const COMMON = 'Común';
export const PROJECTS = 'Proyectos';

/** Minúsculas y sin tildes, para buscar */
export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function folderOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Todas las notas del árbol, aplanadas */
export function allNotes(nodes: BrainNode[]): BrainNode[] {
  return nodes.flatMap((n) => (n.type === 'NOTE' ? [n] : allNotes(n.children ?? [])));
}

/** Todas las carpetas del árbol, aplanadas (rutas) */
export function allFolders(nodes: BrainNode[]): string[] {
  return nodes.flatMap((n) =>
    n.type === 'FOLDER' ? [n.path, ...allFolders(n.children ?? [])] : [],
  );
}

export function findNode(nodes: BrainNode[], path: string): BrainNode | undefined {
  for (const n of nodes) {
    if (n.path === path) {
      return n;
    }
    if (n.children && path.startsWith(n.path + '/')) {
      const found = findNode(n.children, path);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}
