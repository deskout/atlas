/** Lo que devuelve el back. En los listados no viene "content". */
export interface Diagram {
  id: number;
  name: string;
  /** JSON de DiagramDoc */
  content?: string;
  createdAt: string;
  updatedAt: string;
}

export type ShapeKind = 'rect' | 'ellipse';
export type Dash = 'solid' | 'dashed';

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Aspecto común de figuras y líneas */
export interface ElementStyle {
  stroke: string;
  /** Solo figuras; 'none' = transparente */
  fill: string;
  strokeWidth: number;
  dash: Dash;
}

/** Rectángulo/cuadrado o elipse/círculo, con texto centrado */
export interface ShapeElement extends ElementStyle, Box {
  id: string;
  type: 'shape';
  kind: ShapeKind;
  text: string;
}

/**
 * Extremo de una línea. Si está enganchado a una figura (shapeId), se pinta en su borde, mirando
 * al otro extremo, y sigue a la figura cuando se mueve; x/y es solo la última posición conocida.
 */
export interface Endpoint extends Point {
  shapeId?: string;
}

/** Línea o flecha (una flecha es una línea con punta en el final, en el inicio o en ambos) */
export interface LineElement extends ElementStyle {
  id: string;
  type: 'line';
  start: Endpoint;
  end: Endpoint;
  startArrow: boolean;
  endArrow: boolean;
  text: string;
}

export type DiagramElement = ShapeElement | LineElement;

export interface View {
  x: number;
  y: number;
  zoom: number;
}

/** Lo que se guarda en "content" */
export interface DiagramDoc {
  elements: DiagramElement[];
  view?: View;
}

export function parseDoc(content: string | undefined | null): DiagramDoc {
  try {
    const doc = JSON.parse(content || '{}');
    return {
      elements: Array.isArray(doc.elements) ? doc.elements : [],
      view: doc.view && typeof doc.view.zoom === 'number' ? doc.view : undefined,
    };
  } catch {
    return { elements: [] };
  }
}

let seq = 0;
export function newId(): string {
  seq = (seq + 1) % 1e6;
  return Date.now().toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6);
}

// ---------- Geometría ----------

export function center(b: Box): Point {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/** Caja con ancho y alto positivos a partir de dos esquinas cualesquiera */
export function boxFromPoints(a: Point, b: Point): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  };
}

export function contains(b: Box, p: Point, margin = 0): boolean {
  return (
    p.x >= b.x - margin && p.x <= b.x + b.w + margin && p.y >= b.y - margin && p.y <= b.y + b.h + margin
  );
}

export function intersects(a: Box, b: Box): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

/** El punto del borde de la figura en la recta que va de su centro hacia "toward" */
export function boundaryPoint(shape: ShapeElement, toward: Point): Point {
  const c = center(shape);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) {
    return c;
  }
  const a = shape.w / 2;
  const b = shape.h / 2;
  let t: number;
  if (shape.kind === 'ellipse') {
    t = 1 / Math.sqrt((dx / (a || 1e-9)) ** 2 + (dy / (b || 1e-9)) ** 2);
  } else {
    t = Math.min(dx === 0 ? Infinity : a / Math.abs(dx), dy === 0 ? Infinity : b / Math.abs(dy));
  }
  return { x: c.x + dx * t, y: c.y + dy * t };
}

/** Si el punto cae dentro de la figura (elipse de verdad, no su caja) */
export function insideShape(shape: ShapeElement, p: Point, margin = 0): boolean {
  if (shape.kind === 'rect') {
    return contains(shape, p, margin);
  }
  const c = center(shape);
  const a = shape.w / 2 + margin;
  const b = shape.h / 2 + margin;
  return ((p.x - c.x) / a) ** 2 + ((p.y - c.y) / b) ** 2 <= 1;
}

/** La figura más arriba bajo el punto (las últimas se pintan encima) */
export function shapeAt(
  elements: DiagramElement[],
  p: Point,
  exclude?: string,
): ShapeElement | undefined {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.type === 'shape' && el.id !== exclude && insideShape(el, p, 4)) {
      return el;
    }
  }
  return undefined;
}

export function shapeMap(elements: DiagramElement[]): Map<string, ShapeElement> {
  const map = new Map<string, ShapeElement>();
  for (const el of elements) {
    if (el.type === 'shape') {
      map.set(el.id, el);
    }
  }
  return map;
}

/** Los dos puntos donde se pinta la línea, resolviendo los extremos enganchados */
export function resolveLine(
  line: LineElement,
  shapes: Map<string, ShapeElement>,
): { a: Point; b: Point } {
  const sa = line.start.shapeId ? shapes.get(line.start.shapeId) : undefined;
  const sb = line.end.shapeId ? shapes.get(line.end.shapeId) : undefined;
  const refA = sa ? center(sa) : line.start;
  const refB = sb ? center(sb) : line.end;
  return {
    a: sa ? boundaryPoint(sa, refB) : { x: line.start.x, y: line.start.y },
    b: sb ? boundaryPoint(sb, refA) : { x: line.end.x, y: line.end.y },
  };
}

/** Tamaño de la punta de flecha según el grosor */
export function arrowSize(strokeWidth: number): number {
  return 9 + strokeWidth * 2.5;
}

/** Triángulo de la punta de flecha con el vértice en "tip", apuntando desde "from" */
export function arrowHead(tip: Point, from: Point, size: number): string {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const spread = Math.PI / 7;
  const p1 = {
    x: tip.x - size * Math.cos(angle - spread),
    y: tip.y - size * Math.sin(angle - spread),
  };
  const p2 = {
    x: tip.x - size * Math.cos(angle + spread),
    y: tip.y - size * Math.sin(angle + spread),
  };
  return [tip, p1, p2].map((p) => `${round(p.x)},${round(p.y)}`).join(' ');
}

/** Acorta el segmento a→b en "by" por el lado de b (para que la línea no asome por la punta) */
export function shorten(a: Point, b: Point, by: number): Point {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len <= by || len === 0) {
    return a;
  }
  const t = (len - by) / len;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Lleva el punto al ángulo de 45° más cercano respecto a "origin" (con Mayús) */
export function snapAngle(origin: Point, p: Point): Point {
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  const len = Math.hypot(dx, dy);
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: origin.x + len * Math.cos(angle), y: origin.y + len * Math.sin(angle) };
}

/** Caja que envuelve los elementos (las líneas, por sus extremos ya resueltos) */
export function boundsOf(elements: DiagramElement[]): Box | null {
  const shapes = shapeMap(elements);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (p: Point) => {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  };
  for (const el of elements) {
    if (el.type === 'shape') {
      add(el);
      add({ x: el.x + el.w, y: el.y + el.h });
    } else {
      const { a, b } = resolveLine(el, shapes);
      add(a);
      add(b);
    }
  }
  return minX === Infinity ? null : { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function round(n: number): number {
  return Math.round(n * 100) / 100;
}

// ---------- Texto ----------

export const FONT_SIZE = 14;
export const LINE_HEIGHT = 18;
export const FONT_FAMILY = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', sans-serif";

let measureCtx: CanvasRenderingContext2D | null | undefined;

function textWidth(text: string): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    if (measureCtx) {
      measureCtx.font = `${FONT_SIZE}px ${FONT_FAMILY}`;
    }
  }
  return measureCtx ? measureCtx.measureText(text).width : text.length * FONT_SIZE * 0.55;
}

/** Parte el texto en líneas que quepan en maxWidth (respeta los saltos de línea escritos) */
export function wrapText(text: string, maxWidth: number): string[] {
  if (!text) {
    return [];
  }
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || textWidth(candidate) <= maxWidth) {
        current = candidate;
      } else {
        out.push(current);
        current = word;
      }
    }
    out.push(current);
  }
  return out;
}
