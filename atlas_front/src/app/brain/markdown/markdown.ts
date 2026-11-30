import { Marked, Tokens } from 'marked';
import DOMPurify from 'dompurify';

/**
 * Markdown de las notas del cerebro, compatible con Obsidian: GFM, [[enlaces]] (también
 * [[Nota|texto]], [[Nota#Sección]] y [[carpeta/Nota]]), checklists marcables y la cabecera
 * YAML (front matter), que no se pinta. El HTML se limpia con DOMPurify.
 */

/** [[destino]] o [[destino|texto]], con un ! delante si es un embed de Obsidian */
const WIKILINK = /^!?\[\[([^[\]|\n]+)(?:\|([^[\]\n]+))?\]\]/;

/** Línea de checklist ("- [ ] algo", "1. [x] algo", también dentro de citas) */
const TASK_LINE = /^((?:\s*>)*\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/;

const FENCE = /^\s*(```|~~~)/;

/** Cabecera YAML de Obsidian: --- al principio, hasta el siguiente --- */
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/;

export interface RenderOptions {
  /** Ruta de la nota a la que apunta un [[enlace]], o null si no existe */
  resolve: (target: string) => string | null;
}

let currentOptions: RenderOptions = { resolve: () => null };
let taskIndex = 0;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const marked = new Marked({
  gfm: true,
  breaks: true,
  extensions: [
    {
      name: 'wikilink',
      level: 'inline',
      start: (src: string) => {
        const index = src.search(/!?\[\[/);
        return index < 0 ? undefined : index;
      },
      tokenizer(src: string) {
        const match = WIKILINK.exec(src);
        if (!match || !match[1].trim()) {
          return undefined;
        }
        const target = match[1].trim();
        return {
          type: 'wikilink',
          raw: match[0],
          target,
          label: (match[2] ?? target.replace(/#/, ' › ')).trim(),
        };
      },
      renderer(token) {
        const path = currentOptions.resolve(token['target']);
        const attrs = path
          ? `class="wikilink" data-path="${escapeHtml(path)}"`
          : `class="wikilink missing" data-target="${escapeHtml(token['target'])}" title="No existe: clic para crearla"`;
        return `<a ${attrs} role="link" tabindex="0">${escapeHtml(token['label'])}</a>`;
      },
    },
  ],
  renderer: {
    link({ href, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    },
    checkbox({ checked }: Tokens.Checkbox) {
      return `<input type="checkbox" class="task" data-task="${taskIndex++}"${checked ? ' checked' : ''}> `;
    },
  },
});

export function stripFrontMatter(content: string): string {
  return content.replace(FRONT_MATTER, '');
}

export function renderMarkdown(content: string, options: RenderOptions): string {
  currentOptions = options;
  taskIndex = 0;
  const html = marked.parse(stripFrontMatter(content), { async: false });
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
}

/**
 * Marca o desmarca la casilla número {@code index} (en orden de aparición) y devuelve el
 * contenido nuevo. Ignora la cabecera YAML y lo que haya dentro de bloques de código.
 */
export function toggleTask(content: string, index: number): string {
  const front = FRONT_MATTER.exec(content)?.[0] ?? '';
  const lines = content.slice(front.length).split('\n');
  let inFence = false;
  let current = 0;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    const match = TASK_LINE.exec(lines[i]);
    if (match) {
      if (current === index) {
        const mark = match[2] === ' ' ? 'x' : ' ';
        lines[i] = match[1] + mark + match[3] + lines[i].slice(match[0].length);
        return front + lines.join('\n');
      }
      current++;
    }
  }
  return content;
}

/**
 * Resuelve un [[enlace]] como Obsidian: por nombre de nota (sin .md), o por ruta si lleva "/".
 * Si hay varias con el mismo nombre, gana la de la misma carpeta y luego la de ruta más corta.
 */
export function resolveLink(
  target: string,
  notes: { name: string; path: string }[],
  fromFolder: string,
): string | null {
  const clean = target.split('#')[0].trim().replace(/\.md$/i, '').toLowerCase();
  if (!clean) {
    return null;
  }
  const candidates = clean.includes('/')
    ? notes.filter((n) => {
        const p = n.path.replace(/\.md$/i, '').toLowerCase();
        return p === clean || p.endsWith('/' + clean);
      })
    : notes.filter((n) => n.name.toLowerCase() === clean);
  if (!candidates.length) {
    return null;
  }
  const sameFolder = candidates.find(
    (n) =>
      n.path.startsWith(fromFolder + '/') && !n.path.slice(fromFolder.length + 1).includes('/'),
  );
  if (sameFolder) {
    return sameFolder.path;
  }
  return [...candidates].sort((a, b) => a.path.length - b.path.length)[0].path;
}
