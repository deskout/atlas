import { describe, expect, it } from 'vitest';
import {
  LineElement,
  ShapeElement,
  boundaryPoint,
  parseDoc,
  resolveLine,
  shapeAt,
  shapeMap,
  snapAngle,
  wrapText,
} from './diagram';

const style = { stroke: '#fff', fill: 'none', strokeWidth: 2, dash: 'solid' as const };

function rect(id: string, x: number, y: number, w: number, h: number): ShapeElement {
  return { id, type: 'shape', kind: 'rect', x, y, w, h, text: '', ...style };
}

function ellipse(id: string, x: number, y: number, w: number, h: number): ShapeElement {
  return { ...rect(id, x, y, w, h), kind: 'ellipse' };
}

describe('boundaryPoint', () => {
  it('corta el lado derecho de un rectángulo', () => {
    expect(boundaryPoint(rect('a', 0, 0, 100, 50), { x: 500, y: 25 })).toEqual({ x: 100, y: 25 });
  });

  it('corta el lado de arriba si la dirección es más vertical', () => {
    const p = boundaryPoint(rect('a', 0, 0, 100, 50), { x: 60, y: -500 });
    expect(p.y).toBe(0);
    expect(p.x).toBeCloseTo(50.5, 1);
  });

  it('queda sobre la elipse', () => {
    const p = boundaryPoint(ellipse('e', 0, 0, 200, 100), { x: 300, y: 200 });
    expect(((p.x - 100) / 100) ** 2 + ((p.y - 50) / 50) ** 2).toBeCloseTo(1, 6);
  });
});

describe('resolveLine', () => {
  it('engancha los dos extremos a los bordes, mirándose entre centros', () => {
    const a = rect('a', 0, 0, 100, 50);
    const b = rect('b', 300, 0, 100, 50);
    const line: LineElement = {
      id: 'l',
      type: 'line',
      start: { x: 0, y: 0, shapeId: 'a' },
      end: { x: 0, y: 0, shapeId: 'b' },
      startArrow: false,
      endArrow: true,
      text: '',
      ...style,
    };
    expect(resolveLine(line, shapeMap([a, b]))).toEqual({ a: { x: 100, y: 25 }, b: { x: 300, y: 25 } });
  });

  it('usa la posición guardada si la figura ya no existe', () => {
    const line: LineElement = {
      id: 'l',
      type: 'line',
      start: { x: 5, y: 6, shapeId: 'borrada' },
      end: { x: 50, y: 60 },
      startArrow: false,
      endArrow: false,
      text: '',
      ...style,
    };
    expect(resolveLine(line, new Map())).toEqual({ a: { x: 5, y: 6 }, b: { x: 50, y: 60 } });
  });
});

describe('shapeAt', () => {
  it('devuelve la de más arriba y respeta la forma de la elipse', () => {
    const els = [rect('abajo', 0, 0, 100, 100), rect('arriba', 50, 50, 100, 100)];
    expect(shapeAt(els, { x: 75, y: 75 })?.id).toBe('arriba');
    expect(shapeAt([ellipse('e', 0, 0, 100, 100)], { x: 2, y: 2 })).toBeUndefined();
  });
});

describe('snapAngle', () => {
  it('lleva al múltiplo de 45° más cercano', () => {
    const p = snapAngle({ x: 0, y: 0 }, { x: 100, y: 8 });
    expect(p.x).toBeCloseTo(Math.hypot(100, 8));
    expect(p.y).toBeCloseTo(0);
  });
});

describe('wrapText', () => {
  it('respeta los saltos de línea y parte lo que no cabe', () => {
    expect(wrapText('uno\ndos', 1000)).toEqual(['uno', 'dos']);
    expect(wrapText('palabra palabra palabra', 60).length).toBeGreaterThan(1);
    expect(wrapText('', 100)).toEqual([]);
  });
});

describe('parseDoc', () => {
  it('aguanta contenido vacío o roto', () => {
    expect(parseDoc('')).toEqual({ elements: [], view: undefined });
    expect(parseDoc('{no es json')).toEqual({ elements: [] });
    expect(parseDoc('{"shapes":[]}').elements).toEqual([]);
  });
});
