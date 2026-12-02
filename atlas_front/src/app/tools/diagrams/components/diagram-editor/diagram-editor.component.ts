import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  inject,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../../../../@core/components/icon/icon.component';
import { IconName } from '../../../../@core/components/icon/icons';
import {
  Box,
  DiagramDoc,
  DiagramElement,
  ElementStyle,
  FONT_FAMILY,
  FONT_SIZE,
  LINE_HEIGHT,
  LineElement,
  Point,
  ShapeElement,
  ShapeKind,
  View,
  arrowHead,
  arrowSize,
  boundsOf,
  boxFromPoints,
  center,
  contains,
  intersects,
  newId,
  resolveLine,
  round,
  shapeAt,
  shapeMap,
  shorten,
  snapAngle,
  wrapText,
} from '../../model/diagram';

type ToolId = 'select' | 'rect' | 'ellipse' | 'line' | 'arrow';
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface ToolDef {
  id: ToolId;
  label: string;
  icon: IconName;
  key: string;
}

/** Lo que se pinta de cada elemento, ya calculado */
interface ShapeView {
  el: ShapeElement;
  lines: string[];
  textY: number;
}

interface LineView {
  el: LineElement;
  a: Point;
  b: Point;
  /** Extremos del trazo, acortados donde hay punta */
  pa: Point;
  pb: Point;
  headA: string | null;
  headB: string | null;
  mid: Point;
  lines: string[];
}

type Drag =
  | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number }
  | { kind: 'move'; start: Point; before: DiagramElement[]; orig: DiagramElement[]; ids: Set<string> }
  | { kind: 'resize'; id: string; handle: Handle; before: DiagramElement[]; orig: ShapeElement }
  | { kind: 'endpoint'; id: string; which: 'start' | 'end'; before: DiagramElement[] }
  | { kind: 'shape'; id: string; start: Point; before: DiagramElement[] }
  | { kind: 'line'; id: string; start: Point; before: DiagramElement[] }
  | { kind: 'marquee'; start: Point; base: string[] };

const GRID = 10;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const HISTORY_LIMIT = 100;
const BG = '#12141c';

export const STROKES = ['#e6e6f0', '#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#94a3b8'];
export const FILLS = [
  'none',
  '#1d2130',
  '#a78bfa2e',
  '#38bdf82e',
  '#34d3992e',
  '#fbbf242e',
  '#fb71852e',
];
export const WIDTHS = [1, 2, 4];

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

/**
 * Editor de diagramas de flujo en SVG: rectángulos, elipses, líneas y flechas (continuas o
 * discontinuas) que se enganchan a las figuras y las siguen al moverlas. Coordenadas de "mundo":
 * la vista solo traslada y escala (view.x/y/zoom). Emite el documento entero cada vez que cambia.
 */
@Component({
  selector: 'app-diagram-editor',
  imports: [IconComponent],
  templateUrl: './diagram-editor.component.html',
  styleUrl: './diagram-editor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeyDown($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(window:blur)': 'spaceDown.set(false)',
  },
})
export class DiagramEditorComponent implements OnInit {
  doc = input.required<DiagramDoc>();
  /** Para el nombre de los ficheros exportados */
  name = input('diagrama');
  changed = output<DiagramDoc>();

  readonly tools: ToolDef[] = [
    { id: 'select', label: 'Seleccionar', icon: 'pointer', key: 'V' },
    { id: 'rect', label: 'Rectángulo (Mayús: cuadrado)', icon: 'square', key: 'R' },
    { id: 'ellipse', label: 'Elipse (Mayús: círculo)', icon: 'ellipse', key: 'O' },
    { id: 'line', label: 'Línea', icon: 'lineSolid', key: 'L' },
    { id: 'arrow', label: 'Flecha', icon: 'arrowUpRight', key: 'A' },
  ];
  readonly strokes = STROKES;
  readonly fills = FILLS;
  readonly widths = WIDTHS;
  readonly handles = HANDLES;
  readonly fontFamily = FONT_FAMILY;
  readonly fontSize = FONT_SIZE;
  readonly lineHeight = LINE_HEIGHT;
  readonly bg = BG;

  elements = signal<DiagramElement[]>([]);
  selection = signal<string[]>([]);
  tool = signal<ToolId>('select');
  view = signal<View>({ x: 0, y: 0, zoom: 1 });
  /** Estilo para lo nuevo; al cambiarlo con algo seleccionado, se aplica también a eso */
  style = signal<ElementStyle>({ stroke: '#a78bfa', fill: '#a78bfa2e', strokeWidth: 2, dash: 'solid' });
  marquee = signal<Box | null>(null);
  /** Figura a la que se engancharía la línea que se está dibujando */
  target = signal<string | null>(null);
  editing = signal<{ id: string; value: string } | null>(null);
  spaceDown = signal(false);
  panning = signal(false);
  openMenu = signal<'stroke' | 'fill' | 'export' | null>(null);

  private undoStack = signal<DiagramElement[][]>([]);
  private redoStack = signal<DiagramElement[][]>([]);
  canUndo = computed(() => this.undoStack().length > 0);
  canRedo = computed(() => this.redoStack().length > 0);

  private injector = inject(Injector);
  private drag: Drag | null = null;
  private clipboard: DiagramElement[] = [];
  private pasteCount = 0;

  private svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private layer = viewChild.required<ElementRef<SVGGElement>>('layer');
  private textarea = viewChild<ElementRef<HTMLTextAreaElement>>('textarea');

  // ---------- Derivados ----------

  private shapes = computed(() => shapeMap(this.elements()));

  views = computed<(ShapeView | LineView)[]>(() => {
    const shapes = this.shapes();
    return this.elements().map((el) => {
      if (el.type === 'shape') {
        const pad = el.kind === 'ellipse' ? el.w * 0.15 + 8 : 10;
        const lines = wrapText(el.text, Math.max(20, el.w - pad * 2));
        const textY = el.y + el.h / 2 - ((lines.length - 1) * LINE_HEIGHT) / 2;
        return { el, lines, textY };
      }
      const { a, b } = resolveLine(el, shapes);
      const size = arrowSize(el.strokeWidth);
      return {
        el,
        a,
        b,
        pa: el.startArrow ? shorten(b, a, size * 0.7) : a,
        pb: el.endArrow ? shorten(a, b, size * 0.7) : b,
        headA: el.startArrow ? arrowHead(a, b, size) : null,
        headB: el.endArrow ? arrowHead(b, a, size) : null,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        lines: wrapText(el.text, 220),
      };
    });
  });

  selected = computed(() => {
    const ids = new Set(this.selection());
    return this.elements().filter((e) => ids.has(e.id));
  });

  /** La única figura seleccionada (para los tiradores de tamaño) */
  singleShape = computed(() => {
    const sel = this.selected();
    return sel.length === 1 && sel[0].type === 'shape' ? sel[0] : null;
  });

  /** La única línea seleccionada (para sus extremos y sus puntas) */
  singleLine = computed<LineView | null>(() => {
    const sel = this.selected();
    if (sel.length !== 1 || sel[0].type !== 'line') {
      return null;
    }
    const id = sel[0].id;
    return (this.views().find((v) => v.el.id === id) as LineView) ?? null;
  });

  selectionBox = computed(() => {
    const sel = this.selected();
    return sel.length > 1 ? boundsOf(sel) : null;
  });

  transform = computed(() => {
    const v = this.view();
    return `translate(${v.x} ${v.y}) scale(${v.zoom})`;
  });

  /** Tamaños que no deben crecer con el zoom (tiradores, zonas de clic) */
  px = computed(() => 1 / this.view().zoom);

  zoomLabel = computed(() => `${Math.round(this.view().zoom * 100)}%`);

  gridSize = computed(() => GRID * 2 * this.view().zoom);

  cursor = computed(() => {
    if (this.panning()) {
      return 'grabbing';
    }
    if (this.spaceDown()) {
      return 'grab';
    }
    return this.tool() === 'select' ? 'default' : 'crosshair';
  });

  /** Dónde va el cuadro de texto que edita una figura o una línea (en píxeles de pantalla) */
  editorBox = computed(() => {
    const editing = this.editing();
    if (!editing) {
      return null;
    }
    const v = this.view();
    const item = this.views().find((x) => x.el.id === editing.id);
    if (!item) {
      return null;
    }
    let box: Box;
    if (item.el.type === 'shape') {
      box = item.el;
    } else {
      const mid = (item as LineView).mid;
      box = { x: mid.x - 110, y: mid.y - 22, w: 220, h: 44 };
    }
    return {
      left: box.x * v.zoom + v.x,
      top: box.y * v.zoom + v.y,
      width: Math.max(80, box.w * v.zoom),
      height: Math.max(36, box.h * v.zoom),
      fontSize: FONT_SIZE * v.zoom,
    };
  });

  ngOnInit(): void {
    const doc = this.doc();
    this.elements.set(structuredClone(doc.elements));
    if (doc.view) {
      this.view.set(doc.view);
    } else {
      setTimeout(() => this.fit(false));
    }
  }

  // ---------- Herramientas y estilo ----------

  setTool(tool: ToolId): void {
    this.tool.set(tool);
    this.commitText();
    if (tool !== 'select') {
      this.selection.set([]);
    }
  }

  setStroke(stroke: string): void {
    this.applyStyle({ stroke });
    this.openMenu.set(null);
  }

  setFill(fill: string): void {
    this.applyStyle({ fill });
    this.openMenu.set(null);
  }

  setWidth(strokeWidth: number): void {
    this.applyStyle({ strokeWidth });
  }

  setDash(dash: 'solid' | 'dashed'): void {
    this.applyStyle({ dash });
  }

  toggleMenu(menu: 'stroke' | 'fill' | 'export'): void {
    this.openMenu.update((m) => (m === menu ? null : menu));
  }

  /** Cambia el estilo por defecto y el de lo seleccionado */
  private applyStyle(patch: Partial<ElementStyle>): void {
    this.style.update((s) => ({ ...s, ...patch }));
    const ids = new Set(this.selection());
    if (!ids.size) {
      return;
    }
    this.mutate((els) =>
      els.map((e) => {
        if (!ids.has(e.id)) {
          return e;
        }
        const p = { ...patch };
        if (e.type === 'line') {
          delete p.fill;
        }
        return { ...e, ...p };
      }),
    );
  }

  /** El estilo seleccionado se refleja en la barra (si hay uno solo) */
  private syncStyle(): void {
    const sel = this.selected();
    if (sel.length === 1) {
      const e = sel[0];
      this.style.update((s) => ({
        stroke: e.stroke,
        fill: e.type === 'shape' ? e.fill : s.fill,
        strokeWidth: e.strokeWidth,
        dash: e.dash,
      }));
    }
  }

  setArrow(which: 'startArrow' | 'endArrow', value: boolean): void {
    const line = this.singleLine();
    if (!line) {
      return;
    }
    this.mutate((els) => els.map((e) => (e.id === line.el.id ? { ...e, [which]: value } : e)));
  }

  // ---------- Historial ----------

  /** Aplica un cambio guardando antes el estado para deshacer */
  private mutate(fn: (els: DiagramElement[]) => DiagramElement[]): void {
    const before = this.elements();
    const after = fn(before);
    if (after === before) {
      return;
    }
    this.pushHistory(before);
    this.elements.set(after);
    this.emit();
  }

  private pushHistory(before: DiagramElement[]): void {
    this.undoStack.update((s) => [...s.slice(-HISTORY_LIMIT + 1), before]);
    this.redoStack.set([]);
  }

  undo(): void {
    this.commitText();
    const stack = this.undoStack();
    if (!stack.length) {
      return;
    }
    this.redoStack.update((s) => [...s, this.elements()]);
    this.elements.set(stack[stack.length - 1]);
    this.undoStack.set(stack.slice(0, -1));
    this.pruneSelection();
    this.emit();
  }

  redo(): void {
    this.commitText();
    const stack = this.redoStack();
    if (!stack.length) {
      return;
    }
    this.undoStack.update((s) => [...s, this.elements()]);
    this.elements.set(stack[stack.length - 1]);
    this.redoStack.set(stack.slice(0, -1));
    this.pruneSelection();
    this.emit();
  }

  private pruneSelection(): void {
    const ids = new Set(this.elements().map((e) => e.id));
    this.selection.update((sel) => sel.filter((id) => ids.has(id)));
  }

  private emit(): void {
    this.changed.emit({ elements: this.elements(), view: this.view() });
  }

  // ---------- Puntero ----------

  private toWorld(e: { clientX: number; clientY: number }): Point {
    const rect = this.svg().nativeElement.getBoundingClientRect();
    const v = this.view();
    return { x: (e.clientX - rect.left - v.x) / v.zoom, y: (e.clientY - rect.top - v.y) / v.zoom };
  }

  private snap(p: Point, e: { altKey: boolean }): Point {
    return e.altKey ? p : { x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID };
  }

  onPointerDown(e: PointerEvent): void {
    this.openMenu.set(null);
    if (this.editing()) {
      this.commitText();
    }
    const svg = this.svg().nativeElement;
    svg.setPointerCapture(e.pointerId);

    if (e.button === 1 || this.spaceDown()) {
      const v = this.view();
      this.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
      this.panning.set(true);
      e.preventDefault();
      return;
    }
    if (e.button !== 0) {
      return;
    }

    const p = this.toWorld(e);
    const tool = this.tool();

    if (tool === 'rect' || tool === 'ellipse') {
      this.startShape(tool, this.snap(p, e));
      return;
    }
    if (tool === 'line' || tool === 'arrow') {
      this.startLine(p, e, tool === 'arrow');
      return;
    }

    const target = e.target as Element;
    const handle = target.closest('[data-handle]')?.getAttribute('data-handle') as Handle | null;
    const shape = this.singleShape();
    if (handle && shape) {
      this.drag = { kind: 'resize', id: shape.id, handle, before: this.elements(), orig: shape };
      return;
    }
    const endpoint = target.closest('[data-endpoint]')?.getAttribute('data-endpoint');
    const line = this.singleLine();
    if (endpoint && line) {
      this.drag = {
        kind: 'endpoint',
        id: line.el.id,
        which: endpoint as 'start' | 'end',
        before: this.elements(),
      };
      return;
    }

    const id = target.closest('[data-id]')?.getAttribute('data-id');
    if (id) {
      if (e.shiftKey) {
        this.selection.update((sel) =>
          sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id],
        );
      } else if (!this.selection().includes(id)) {
        this.selection.set([id]);
      }
      this.syncStyle();
      if (!this.selection().includes(id)) {
        return;
      }
      const ids = new Set(this.selection());
      this.drag = {
        kind: 'move',
        start: p,
        before: this.elements(),
        orig: this.elements(),
        ids,
      };
      return;
    }

    // Vacío: selección por recuadro
    const base = e.shiftKey ? this.selection() : [];
    this.selection.set(base);
    this.drag = { kind: 'marquee', start: p, base };
  }

  onPointerMove(e: PointerEvent): void {
    const drag = this.drag;
    if (!drag) {
      if (this.tool() === 'line' || this.tool() === 'arrow') {
        this.target.set(shapeAt(this.elements(), this.toWorld(e))?.id ?? null);
      }
      return;
    }
    const p = this.toWorld(e);

    switch (drag.kind) {
      case 'pan':
        this.view.update((v) => ({
          ...v,
          x: drag.vx + e.clientX - drag.sx,
          y: drag.vy + e.clientY - drag.sy,
        }));
        break;

      case 'move': {
        let dx = p.x - drag.start.x;
        let dy = p.y - drag.start.y;
        if (!e.altKey) {
          dx = Math.round(dx / GRID) * GRID;
          dy = Math.round(dy / GRID) * GRID;
        }
        this.elements.set(drag.orig.map((el) => this.moved(el, dx, dy, drag.ids)));
        break;
      }

      case 'resize':
        this.elements.update((els) =>
          els.map((el) =>
            el.id === drag.id ? { ...el, ...this.resized(drag.orig, drag.handle, this.snap(p, e)) } : el,
          ),
        );
        break;

      case 'endpoint':
      case 'line': {
        const which = drag.kind === 'line' ? 'end' : drag.which;
        const line = this.elements().find((x) => x.id === drag.id) as LineElement;
        const other = which === 'end' ? line.start : line.end;
        const otherShape = other.shapeId;
        const hit = shapeAt(this.elements(), p, otherShape);
        this.target.set(hit?.id ?? null);
        let point = hit ? p : this.snap(p, e);
        if (!hit && e.shiftKey) {
          const origin = otherShape ? center(this.shapes().get(otherShape)!) : other;
          point = snapAngle(origin, p);
        }
        const ep = { x: round(point.x), y: round(point.y), ...(hit ? { shapeId: hit.id } : {}) };
        this.elements.update((els) =>
          els.map((el) => (el.id === drag.id ? { ...el, [which]: ep } : el)),
        );
        break;
      }

      case 'shape': {
        let q = this.snap(p, e);
        if (e.shiftKey) {
          const size = Math.max(Math.abs(q.x - drag.start.x), Math.abs(q.y - drag.start.y));
          q = {
            x: drag.start.x + size * Math.sign(q.x - drag.start.x || 1),
            y: drag.start.y + size * Math.sign(q.y - drag.start.y || 1),
          };
        }
        const box = boxFromPoints(drag.start, q);
        this.elements.update((els) => els.map((el) => (el.id === drag.id ? { ...el, ...box } : el)));
        break;
      }

      case 'marquee': {
        const box = boxFromPoints(drag.start, p);
        this.marquee.set(box);
        const shapes = this.shapes();
        const hits = this.elements()
          .filter((el) => {
            if (el.type === 'shape') {
              return intersects(box, el);
            }
            const { a, b } = resolveLine(el, shapes);
            return contains(box, a) && contains(box, b);
          })
          .map((el) => el.id);
        this.selection.set([...new Set([...drag.base, ...hits])]);
        break;
      }
    }
  }

  onPointerUp(e: PointerEvent): void {
    const drag = this.drag;
    this.drag = null;
    this.panning.set(false);
    this.marquee.set(null);
    this.target.set(null);
    const svg = this.svg().nativeElement;
    if (svg.hasPointerCapture(e.pointerId)) {
      svg.releasePointerCapture(e.pointerId);
    }
    if (!drag) {
      return;
    }

    switch (drag.kind) {
      case 'pan':
        this.emit();
        break;
      case 'marquee':
        this.syncStyle();
        break;
      case 'shape':
        this.finishShape(drag.id, drag.start, drag.before);
        break;
      case 'line':
        this.finishLine(drag.id, drag.before);
        break;
      default:
        if (this.elements() !== drag.before && JSON.stringify(this.elements()) !== JSON.stringify(drag.before)) {
          this.pushHistory(drag.before);
          this.emit();
        } else {
          this.elements.set(drag.before);
        }
    }
  }

  onWheel(e: WheelEvent): void {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      // Pellizco del trackpad o Ctrl + rueda: zoom hacia el puntero
      const rect = this.svg().nativeElement.getBoundingClientRect();
      this.zoomAt(this.view().zoom * Math.exp(-e.deltaY * 0.01), {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else {
      this.view.update((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    }
  }

  onDoubleClick(e: MouseEvent): void {
    if (this.tool() !== 'select') {
      return;
    }
    // Con pointer capture, el dblclick llega al <svg>: se mira qué hay bajo el puntero
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const id = under?.closest('[data-id]')?.getAttribute('data-id');
    if (id) {
      this.editText(id);
      return;
    }
    // Doble clic en vacío: rectángulo nuevo ahí mismo, listo para escribir
    const p = this.snap(this.toWorld(e), e);
    const shape = this.newShape('rect', { x: p.x - 70, y: p.y - 35, w: 140, h: 70 });
    this.mutate((els) => [...els, shape]);
    this.selection.set([shape.id]);
    this.editText(shape.id);
  }

  // ---------- Crear ----------

  private newShape(kind: ShapeKind, box: Box): ShapeElement {
    const s = this.style();
    return { id: newId(), type: 'shape', kind, ...box, text: '', ...s };
  }

  private startShape(kind: ShapeKind, p: Point): void {
    const before = this.elements();
    const shape = this.newShape(kind, { x: p.x, y: p.y, w: 0, h: 0 });
    this.elements.set([...before, shape]);
    this.drag = { kind: 'shape', id: shape.id, start: p, before };
  }

  private finishShape(id: string, start: Point, before: DiagramElement[]): void {
    let els = this.elements();
    const shape = els.find((e) => e.id === id) as ShapeElement;
    if (shape.w < 8 && shape.h < 8) {
      // Un clic sin arrastrar: tamaño por defecto, centrada en el clic
      const w = shape.kind === 'ellipse' ? 120 : 140;
      const h = 70;
      els = els.map((e) => (e.id === id ? { ...e, x: start.x - w / 2, y: start.y - h / 2, w, h } : e));
      this.elements.set(els);
    }
    this.pushHistory(before);
    this.selection.set([id]);
    this.tool.set('select');
    this.emit();
  }

  private startLine(p: Point, e: PointerEvent, arrow: boolean): void {
    const before = this.elements();
    const hit = shapeAt(before, p);
    const start = hit ? { x: p.x, y: p.y, shapeId: hit.id } : this.snap(p, e);
    const s = this.style();
    const line: LineElement = {
      id: newId(),
      type: 'line',
      start,
      end: { x: start.x, y: start.y },
      startArrow: false,
      endArrow: arrow,
      text: '',
      stroke: s.stroke,
      fill: 'none',
      strokeWidth: s.strokeWidth,
      dash: s.dash,
    };
    this.elements.set([...before, line]);
    this.drag = { kind: 'line', id: line.id, start: p, before };
  }

  private finishLine(id: string, before: DiagramElement[]): void {
    const line = this.elements().find((e) => e.id === id) as LineElement;
    const { a, b } = resolveLine(line, this.shapes());
    const sameShape = line.start.shapeId && line.start.shapeId === line.end.shapeId;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 6 || sameShape) {
      this.elements.set(before);
      return;
    }
    this.pushHistory(before);
    this.selection.set([id]);
    this.tool.set('select');
    this.emit();
  }

  // ---------- Mover y redimensionar ----------

  private moved(el: DiagramElement, dx: number, dy: number, ids: Set<string>): DiagramElement {
    if (el.type === 'shape') {
      return ids.has(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el;
    }
    if (!ids.has(el.id)) {
      return el;
    }
    // Una línea que se mueve se suelta de las figuras que no se mueven con ella
    const shapes = this.shapes();
    const { a, b } = resolveLine(el, shapes);
    const move = (ep: typeof el.start, resolved: Point) =>
      ep.shapeId && ids.has(ep.shapeId) && shapes.has(ep.shapeId)
        ? ep
        : { x: round(resolved.x + dx), y: round(resolved.y + dy) };
    return { ...el, start: move(el.start, a), end: move(el.end, b) };
  }

  private resized(o: ShapeElement, handle: Handle, p: Point): Box {
    let x1 = o.x;
    let y1 = o.y;
    let x2 = o.x + o.w;
    let y2 = o.y + o.h;
    if (handle.includes('w')) x1 = p.x;
    if (handle.includes('e')) x2 = p.x;
    if (handle.includes('n')) y1 = p.y;
    if (handle.includes('s')) y2 = p.y;
    const box = boxFromPoints({ x: x1, y: y1 }, { x: x2, y: y2 });
    return { ...box, w: Math.max(box.w, GRID), h: Math.max(box.h, GRID) };
  }

  handlePos(shape: ShapeElement, h: Handle): Point {
    const x = h.includes('w') ? shape.x : h.includes('e') ? shape.x + shape.w : shape.x + shape.w / 2;
    const y = h.includes('n') ? shape.y : h.includes('s') ? shape.y + shape.h : shape.y + shape.h / 2;
    return { x, y };
  }

  // ---------- Texto ----------

  editText(id: string): void {
    const el = this.elements().find((e) => e.id === id);
    if (!el) {
      return;
    }
    this.selection.set([id]);
    this.editing.set({ id, value: el.text });
    afterNextRender(
      () => {
        const ta = this.textarea()?.nativeElement;
        ta?.focus();
        ta?.select();
      },
      { injector: this.injector },
    );
  }

  onTextKey(e: KeyboardEvent): void {
    e.stopPropagation();
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
      e.preventDefault();
      this.commitText();
    }
  }

  commitText(): void {
    const editing = this.editing();
    if (!editing) {
      return;
    }
    this.editing.set(null);
    const value = editing.value.replace(/\s+$/, '');
    const el = this.elements().find((e) => e.id === editing.id);
    if (el && el.text !== value) {
      this.mutate((els) => els.map((e) => (e.id === editing.id ? { ...e, text: value } : e)));
    }
  }

  // ---------- Orden, copiar, borrar ----------

  toFront(): void {
    const ids = new Set(this.selection());
    this.mutate((els) => [...els.filter((e) => !ids.has(e.id)), ...els.filter((e) => ids.has(e.id))]);
  }

  toBack(): void {
    const ids = new Set(this.selection());
    this.mutate((els) => [...els.filter((e) => ids.has(e.id)), ...els.filter((e) => !ids.has(e.id))]);
  }

  deleteSelection(): void {
    const ids = new Set(this.selection());
    if (!ids.size) {
      return;
    }
    const shapes = this.shapes();
    this.mutate((els) =>
      els
        .filter((e) => !ids.has(e.id))
        // Las líneas enganchadas a lo borrado se quedan donde estaban, sueltas
        .map((e) => {
          if (e.type !== 'line') {
            return e;
          }
          const { a, b } = resolveLine(e, shapes);
          const free = (ep: typeof e.start, p: Point) =>
            ep.shapeId && ids.has(ep.shapeId) ? { x: round(p.x), y: round(p.y) } : ep;
          return { ...e, start: free(e.start, a), end: free(e.end, b) };
        }),
    );
    this.selection.set([]);
  }

  copy(): void {
    this.clipboard = structuredClone(this.selected());
    this.pasteCount = 0;
  }

  paste(): void {
    if (!this.clipboard.length) {
      return;
    }
    this.pasteCount++;
    const offset = 20 * this.pasteCount;
    const ids = new Map(this.clipboard.map((e) => [e.id, newId()]));
    const shapes = shapeMap(this.clipboard);
    const copies = this.clipboard.map((e): DiagramElement => {
      if (e.type === 'shape') {
        return { ...e, id: ids.get(e.id)!, x: e.x + offset, y: e.y + offset };
      }
      // Si la figura a la que iba enganchada también se copia, la copia va a la copia
      const { a, b } = resolveLine(e, new Map([...this.shapes(), ...shapes]));
      const ep = (end: typeof e.start, p: Point) =>
        end.shapeId && shapes.has(end.shapeId)
          ? { x: p.x + offset, y: p.y + offset, shapeId: ids.get(end.shapeId) }
          : { x: round(p.x + offset), y: round(p.y + offset) };
      return { ...e, id: ids.get(e.id)!, start: ep(e.start, a), end: ep(e.end, b) };
    });
    this.mutate((els) => [...els, ...copies]);
    this.selection.set(copies.map((c) => c.id));
  }

  duplicate(): void {
    this.copy();
    this.paste();
  }

  selectAll(): void {
    this.selection.set(this.elements().map((e) => e.id));
  }

  private nudge(dx: number, dy: number): void {
    const ids = new Set(this.selection());
    if (!ids.size) {
      return;
    }
    this.mutate((els) => els.map((el) => this.moved(el, dx, dy, ids)));
  }

  // ---------- Teclado ----------

  onKeyDown(e: KeyboardEvent): void {
    const t = e.target as HTMLElement;
    // Editando un texto, las teclas son para el texto (aunque el cuadro aún no tenga el foco)
    if (this.editing()) {
      return;
    }
    if (t.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('.dialog-overlay')) {
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (e.key === ' ') {
      this.spaceDown.set(true);
      e.preventDefault();
      return;
    }
    if (mod) {
      const actions: Record<string, () => void> = {
        z: () => (e.shiftKey ? this.redo() : this.undo()),
        y: () => this.redo(),
        c: () => this.copy(),
        x: () => {
          this.copy();
          this.deleteSelection();
        },
        v: () => this.paste(),
        d: () => this.duplicate(),
        a: () => this.selectAll(),
        '0': () => this.zoomTo(1),
        '=': () => this.zoomBy(1.2),
        '+': () => this.zoomBy(1.2),
        '-': () => this.zoomBy(1 / 1.2),
      };
      const action = actions[key];
      if (action) {
        e.preventDefault();
        action();
      }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.deleteSelection();
      return;
    }
    if (e.key === 'Escape') {
      this.selection.set([]);
      this.tool.set('select');
      this.openMenu.set(null);
      return;
    }
    if (e.key === 'Enter' && this.selection().length === 1) {
      e.preventDefault();
      this.editText(this.selection()[0]);
      return;
    }
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (arrows[e.key] && this.selection().length) {
      e.preventDefault();
      const step = e.shiftKey ? GRID : 1;
      this.nudge(arrows[e.key][0] * step, arrows[e.key][1] * step);
      return;
    }
    const tool = this.tools.find((x) => x.key.toLowerCase() === key || (key === 'e' && x.id === 'ellipse'));
    if (tool && !e.altKey) {
      this.setTool(tool.id);
      return;
    }
    if (key === 'd' && !e.altKey) {
      this.setDash(this.style().dash === 'solid' ? 'dashed' : 'solid');
    }
  }

  onKeyUp(e: KeyboardEvent): void {
    if (e.key === ' ') {
      this.spaceDown.set(false);
    }
  }

  // ---------- Zoom ----------

  private zoomAt(zoom: number, screen: Point): void {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    this.view.update((v) => ({
      zoom: z,
      x: screen.x - ((screen.x - v.x) / v.zoom) * z,
      y: screen.y - ((screen.y - v.y) / v.zoom) * z,
    }));
  }

  private screenCenter(): Point {
    const rect = this.svg().nativeElement.getBoundingClientRect();
    return { x: rect.width / 2, y: rect.height / 2 };
  }

  zoomBy(factor: number): void {
    this.zoomAt(this.view().zoom * factor, this.screenCenter());
    this.emit();
  }

  zoomTo(zoom: number): void {
    this.zoomAt(zoom, this.screenCenter());
    this.emit();
  }

  /** Encaja todo el diagrama en la vista (sin pasar del 100 %) */
  fit(emit = true): void {
    const rect = this.svg().nativeElement.getBoundingClientRect();
    const b = boundsOf(this.elements());
    if (!b) {
      this.view.set({ x: rect.width / 2, y: rect.height / 2, zoom: 1 });
    } else {
      const pad = 60;
      const zoom = Math.min(
        1,
        Math.max(MIN_ZOOM, Math.min((rect.width - pad * 2) / (b.w || 1), (rect.height - pad * 2) / (b.h || 1))),
      );
      this.view.set({
        zoom,
        x: rect.width / 2 - (b.x + b.w / 2) * zoom,
        y: rect.height / 2 - (b.y + b.h / 2) * zoom,
      });
    }
    if (emit) {
      this.emit();
    }
  }

  // ---------- Exportar ----------

  /** SVG autónomo con todo el diagrama (sin selección ni tiradores) */
  private buildSvg(): { svg: string; width: number; height: number } | null {
    const b = boundsOf(this.elements());
    if (!b) {
      return null;
    }
    const pad = 24;
    const width = Math.ceil(b.w + pad * 2);
    const height = Math.ceil(b.h + pad * 2);
    const layer = this.layer().nativeElement.cloneNode(true) as SVGGElement;
    layer.querySelectorAll('.hit').forEach((n) => n.remove());
    layer.removeAttribute('transform');
    layer.setAttribute('transform', `translate(${pad - b.x} ${pad - b.y})`);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('xmlns', ns);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('font-family', FONT_FAMILY);
    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', BG);
    svg.append(bg, layer);
    const xml = new XMLSerializer().serializeToString(svg).replace(/ _ng[a-z]+-[a-z0-9-]+=""/g, '');
    return { svg: xml, width, height };
  }

  exportSvg(): void {
    this.openMenu.set(null);
    const built = this.buildSvg();
    if (built) {
      this.download(new Blob([built.svg], { type: 'image/svg+xml' }), 'svg');
    }
  }

  exportPng(): void {
    this.openMenu.set(null);
    const built = this.buildSvg();
    if (!built) {
      return;
    }
    const scale = 2;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = built.width * scale;
      canvas.height = built.height * scale;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => blob && this.download(blob, 'png'), 'image/png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(built.svg);
  }

  private download(blob: Blob, ext: string): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.name().trim() || 'diagrama'}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Plantilla ----------

  isShape(v: ShapeView | LineView): v is ShapeView {
    return v.el.type === 'shape';
  }

  asLine(v: ShapeView | LineView): LineView {
    return v as LineView;
  }

  dashArray(el: { dash: string; strokeWidth: number }): string | null {
    return el.dash === 'dashed' ? `${el.strokeWidth * 4 + 2} ${el.strokeWidth * 3 + 2}` : null;
  }

  isSelected(id: string): boolean {
    return this.selection().includes(id);
  }

  fillPreview(fill: string): string {
    return fill === 'none' ? 'transparent' : fill;
  }
}
