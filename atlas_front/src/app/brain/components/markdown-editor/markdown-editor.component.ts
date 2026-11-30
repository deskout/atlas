import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { EditorSelection, EditorState, Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  ViewUpdate,
  keymap,
  placeholder,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownKeymap, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import {
  Completion,
  CompletionContext,
  CompletionResult,
  autocompletion,
  startCompletion,
} from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';
import { buildTable, columnAt, isTable, isTableLine, moveInTable } from '../../markdown/tables';

const WIKILINK_GLOBAL = /\[\[([^[\]|\n]+)(?:\|[^[\]\n]*)?\]\]/g;

/** Colores del Markdown mientras se escribe (a juego con el tema oscuro de Atlas). */
const highlightStyle = HighlightStyle.define([
  { tag: t.heading1, fontSize: '1.45em', fontWeight: '700', color: '#f4f2ff' },
  { tag: t.heading2, fontSize: '1.25em', fontWeight: '700', color: '#f4f2ff' },
  { tag: t.heading3, fontSize: '1.1em', fontWeight: '650', color: '#f4f2ff' },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '650', color: '#f4f2ff' },
  { tag: t.strong, fontWeight: '700', color: '#ffffff' },
  { tag: t.emphasis, fontStyle: 'italic', color: '#e9e3ff' },
  { tag: t.strikethrough, textDecoration: 'line-through', color: '#9a9cb0' },
  { tag: [t.link, t.url], color: '#7dd3fc' },
  {
    tag: t.monospace,
    color: '#f0abfc',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  { tag: t.quote, color: '#b8b9cc', fontStyle: 'italic' },
  { tag: [t.processingInstruction, t.meta], color: '#6f6a92' },
  { tag: t.list, color: '#c4b5fd' },
  { tag: t.contentSeparator, color: '#6f6a92' },
]);

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      fontSize: '15.5px',
      color: 'var(--color-text)',
      backgroundColor: 'transparent',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-sans)', lineHeight: '1.7' },
    '.cm-content': { padding: '4px 0 40px', caretColor: 'var(--color-accent-glow)' },
    '.cm-line': { padding: '0' },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--color-accent-glow)',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
      { backgroundColor: 'rgba(139, 92, 246, 0.35) !important' },
    '.cm-placeholder': { color: 'var(--color-text-faint)' },
    '.cm-table-line': {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '13.5px',
      whiteSpace: 'pre',
    },
    '.cm-wikilink': {
      color: 'var(--color-accent-glow)',
      backgroundColor: 'rgba(139, 92, 246, 0.12)',
      borderRadius: '4px',
    },
    '.cm-tooltip': {
      border: '1px solid var(--color-border-strong)',
      backgroundColor: 'var(--color-surface-2)',
      borderRadius: '12px',
      overflow: 'hidden',
      boxShadow: 'var(--shadow-md)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
      fontFamily: 'var(--font-sans)',
      maxHeight: '260px',
      padding: '4px',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
      padding: '6px 10px',
      borderRadius: '8px',
      color: 'var(--color-text-muted)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'var(--color-accent-soft)',
      color: 'var(--color-text)',
    },
    '.cm-completionMatchedText': {
      textDecoration: 'none',
      color: 'var(--color-accent-glow)',
      fontWeight: '650',
    },
    '.cm-completionDetail': {
      marginLeft: '10px',
      fontStyle: 'normal',
      color: 'var(--color-text-faint)',
    },
    '.cm-completionIcon': { display: 'none' },
  },
  { dark: true },
);

/** Resalta los [[enlaces]] dentro del editor. */
const wikilinkHighlighter = ViewPlugin.fromClass(
  class {
    decorations;
    private decorator = new MatchDecorator({
      regexp: WIKILINK_GLOBAL,
      decoration: Decoration.mark({ class: 'cm-wikilink' }),
    });

    constructor(view: EditorView) {
      this.decorations = this.decorator.createDeco(view);
    }

    update(update: ViewUpdate): void {
      this.decorations = this.decorator.updateDeco(update, this.decorations);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

/** Las filas de tabla en monoespaciada: así las columnas alineadas se ven rectas */
const tableLineDecoration = Decoration.line({ class: 'cm-table-line' });

function tableLines(view: EditorView) {
  const ranges = [];
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos);
      if (isTableLine(line.text)) {
        ranges.push(tableLineDecoration.range(line.from));
      }
      pos = line.to + 1;
    }
  }
  return Decoration.set(ranges);
}

const tableLineHighlighter = ViewPlugin.fromClass(
  class {
    decorations;

    constructor(view: EditorView) {
      this.decorations = tableLines(view);
    }

    update(update: ViewUpdate): void {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = tableLines(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

/**
 * Editor de Markdown con CodeMirror 6. Se crea con un contenido inicial y avisa de cada cambio;
 * para cambiar de nota, el padre lo vuelve a crear (así cada nota tiene su propio deshacer).
 */
@Component({
  selector: 'app-markdown-editor',
  template: '<div class="cm-host" #host></div>',
  styles: `
    :host,
    .cm-host {
      display: block;
      height: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownEditorComponent implements AfterViewInit, OnDestroy {
  initialContent = input('');
  placeholderText = input('Escribe aquí… usa [[ para enlazar otra nota');
  /** Nombres de las notas para el autocompletado de [[ (con carpeta si se repiten) */
  titles = input<string[]>([]);

  contentChange = output<string>();
  /** Cmd/Ctrl + clic sobre un [[enlace]] */
  linkOpen = output<string>();

  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  private view?: EditorView;

  ngAfterViewInit(): void {
    this.view = new EditorView({
      parent: this.host().nativeElement,
      state: EditorState.create({
        doc: untracked(() => this.initialContent()),
        extensions: this.extensions(),
      }),
    });
  }

  ngOnDestroy(): void {
    this.view?.destroy();
  }

  focus(): void {
    this.view?.focus();
  }

  /** Sustituye el contenido completo (p. ej. al marcar una casilla en la vista de lectura). */
  replaceContent(content: string): void {
    const view = this.view;
    if (!view || view.state.doc.toString() === content) {
      return;
    }
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: content } });
  }

  // ---------- Acciones de la barra de herramientas ----------

  /** Rodea la selección (p. ej. con ** para negrita). */
  wrap(before: string, after = before, fallback = 'texto'): void {
    const view = this.view;
    if (!view) {
      return;
    }
    view.dispatch(
      view.state.changeByRange((range) => {
        const selected = view.state.sliceDoc(range.from, range.to) || fallback;
        const insert = before + selected + after;
        return {
          changes: { from: range.from, to: range.to, insert },
          range: EditorSelection.range(
            range.from + before.length,
            range.from + before.length + selected.length,
          ),
        };
      }),
    );
    view.focus();
  }

  /** Añade (o quita, si ya lo tienen todas) un prefijo a las líneas seleccionadas. */
  toggleLinePrefix(prefix: string): void {
    const view = this.view;
    if (!view) {
      return;
    }
    const { state } = view;
    const lines = new Set<number>();
    for (const range of state.selection.ranges) {
      for (let pos = range.from; pos <= range.to;) {
        const line = state.doc.lineAt(pos);
        lines.add(line.number);
        pos = line.to + 1;
      }
    }
    const all = [...lines].map((n) => state.doc.line(n));
    const remove = all.every((line) => line.text.startsWith(prefix));
    view.dispatch({
      changes: all.map((line) =>
        remove
          ? { from: line.from, to: line.from + prefix.length, insert: '' }
          : { from: line.from, insert: prefix },
      ),
    });
    view.focus();
  }

  /** Abre [[ y deja que el autocompletado sugiera notas. */
  insertWikilink(): void {
    const view = this.view;
    if (!view) {
      return;
    }
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    if (selected) {
      this.wrap('[[', ']]');
      return;
    }
    view.dispatch({ changes: { from, insert: '[[' }, selection: { anchor: from + 2 } });
    view.focus();
    startCompletion(view);
  }

  /** Inserta una tabla en su propio bloque y deja seleccionada la primera cabecera */
  insertTable(rows: number, cols: number): void {
    const view = this.view;
    if (!view) {
      return;
    }
    const { state } = view;
    const line = state.doc.lineAt(state.selection.main.head);
    const table = buildTable(rows, cols);
    // Una tabla necesita una línea en blanco delante si va detrás de un párrafo
    const at = line.text.trim() ? line.to : line.from;
    const before = line.text.trim()
      ? '\n\n'
      : line.number > 1 && state.doc.line(line.number - 1).text.trim()
        ? '\n'
        : '';
    const nextLine = line.number < state.doc.lines ? state.doc.line(line.number + 1).text : '';
    const after = line.text.trim() || nextLine.trim() ? '\n\n' : '\n';
    const start = at + before.length + 2;
    view.dispatch({
      changes: { from: at, to: line.text.trim() ? at : line.to, insert: before + table + after },
      selection: EditorSelection.range(start, start + 'Columna 1'.length),
      scrollIntoView: true,
    });
    view.focus();
  }

  /** Tab / Mayús+Tab dentro de una tabla: alinea y salta de celda. Fuera de una tabla, nada. */
  private tableTab(view: EditorView, dir: 1 | -1): boolean {
    const { state } = view;
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    if (!isTableLine(line.text)) {
      return false;
    }
    let first = line.number;
    let last = line.number;
    while (first > 1 && isTableLine(state.doc.line(first - 1).text)) {
      first--;
    }
    while (last < state.doc.lines && isTableLine(state.doc.line(last + 1).text)) {
      last++;
    }
    const lines: string[] = [];
    for (let n = first; n <= last; n++) {
      lines.push(state.doc.line(n).text);
    }
    if (!isTable(lines)) {
      return false;
    }
    const move = moveInTable(
      lines,
      line.number - first,
      columnAt(line.text, head - line.from),
      dir,
    );
    const from = state.doc.line(first).from;
    view.dispatch({
      changes: { from, to: state.doc.line(last).to, insert: move.lines.join('\n') },
      selection: EditorSelection.range(from + move.from, from + move.to),
      scrollIntoView: true,
    });
    return true;
  }

  // ---------- Configuración de CodeMirror ----------

  private extensions(): Extension[] {
    return [
      history(),
      // GFM: tablas, tachado y casillas se reconocen (y colorean) mientras se escribe
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(highlightStyle),
      editorTheme,
      EditorView.lineWrapping,
      placeholder(untracked(() => this.placeholderText())),
      wikilinkHighlighter,
      tableLineHighlighter,
      autocompletion({ override: [(context) => this.wikilinkCompletion(context)], icons: false }),
      keymap.of([
        { key: 'Mod-b', run: () => (this.wrap('**'), true) },
        { key: 'Mod-i', run: () => (this.wrap('*'), true) },
        { key: 'Mod-k', run: () => (this.insertWikilink(), true) },
        { key: 'Tab', run: (view) => this.tableTab(view, 1) },
        { key: 'Shift-Tab', run: (view) => this.tableTab(view, -1) },
        ...markdownKeymap,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          this.contentChange.emit(update.state.doc.toString());
        }
      }),
      EditorView.domEventHandlers({
        mousedown: (event, view) => this.onMouseDown(event, view),
      }),
    ];
  }

  private wikilinkCompletion(context: CompletionContext): CompletionResult | null {
    const match = context.matchBefore(/\[\[[^[\]|\n]*/);
    if (!match) {
      return null;
    }
    const query = match.text.slice(2).trim();
    // Si ya hay ]] justo detrás del cursor, no lo duplicamos
    const close = context.state.sliceDoc(context.pos, context.pos + 2) === ']]' ? '' : ']]';
    const options: Completion[] = this.titles().map((title) => ({
      label: title,
      apply: title + close,
    }));
    if (query && !this.titles().some((t) => t.toLowerCase() === query.toLowerCase())) {
      options.push({ label: query, detail: 'nota nueva', apply: query + close, boost: -99 });
    }
    return { from: match.from + 2, options, validFor: /^[^[\]|\n]*$/ };
  }

  private onMouseDown(event: MouseEvent, view: EditorView): boolean {
    if (!(event.metaKey || event.ctrlKey)) {
      return false;
    }
    const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (pos == null) {
      return false;
    }
    const line = view.state.doc.lineAt(pos);
    for (const m of line.text.matchAll(WIKILINK_GLOBAL)) {
      const start = line.from + (m.index ?? 0);
      if (pos >= start && pos <= start + m[0].length) {
        event.preventDefault();
        this.linkOpen.emit(m[1].trim());
        return true;
      }
    }
    return false;
  }
}
