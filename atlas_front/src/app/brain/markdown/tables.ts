/**
 * Tablas Markdown (GFM) en texto plano: crearlas, alinearlas y moverse por sus celdas.
 * Son tablas normales de Markdown, así que Obsidian las lee igual.
 *
 *   | Columna 1 | Columna 2 |
 *   | --------- | --------- |
 *   |           |           |
 */

/** Una línea de tabla: empieza y acaba por | */
const TABLE_LINE = /^\s*\|.*\|\s*$/;
const SEPARATOR_CELL = /^\s*:?-+:?\s*$/;

export interface FormattedTable {
  lines: string[];
  /** Ancho de cada columna (sin los espacios de alrededor) */
  widths: number[];
}

export function isTableLine(line: string): boolean {
  return TABLE_LINE.test(line);
}

/** Celdas de una fila, sin los | de los extremos. Respeta \| dentro de una celda. */
export function splitRow(line: string): string[] {
  const inner = line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '');
  return inner.split(/(?<!\\)\|/).map((cell) => cell.trim());
}

export function isSeparatorRow(line: string): boolean {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((c) => SEPARATOR_CELL.test(c));
}

/** ¿Es una tabla de verdad? (cabecera + fila separadora como mínimo) */
export function isTable(lines: string[]): boolean {
  return lines.length >= 2 && lines.every(isTableLine) && isSeparatorRow(lines[1]);
}

export function buildTable(rows: number, cols: number): string {
  const header = Array.from({ length: cols }, (_, i) => `Columna ${i + 1}`);
  const lines = [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...Array.from({ length: rows }, () => `| ${header.map(() => '').join(' | ')} |`),
  ];
  return formatTable(lines).lines.join('\n');
}

/** Alinea las columnas (rellena con espacios) y completa las filas a las que les falten celdas. */
export function formatTable(lines: string[]): FormattedTable {
  const rows = lines.map(splitRow);
  const cols = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: cols }, (_, c) =>
    Math.max(3, ...rows.map((r, i) => (i === 1 ? 3 : (r[c] ?? '').length))),
  );
  const formatted = rows.map((cells, i) => {
    const padded = widths.map((w, c) => {
      const cell = cells[c] ?? '';
      if (i !== 1) {
        return cell.padEnd(w);
      }
      // Fila separadora: se conserva la alineación (:--, --:, :-:)
      const left = cell.startsWith(':');
      const right = cell.endsWith(':') && cell.length > 1;
      return (left ? ':' : '-') + '-'.repeat(w - 2) + (right ? ':' : '-');
    });
    return `| ${padded.join(' | ')} |`;
  });
  return { lines: formatted, widths };
}

/** Desplazamiento dentro de una fila ya formateada donde empieza la celda número {@code col} */
export function cellOffset(widths: number[], col: number): number {
  let offset = 2;
  for (let c = 0; c < col; c++) {
    offset += widths[c] + 3;
  }
  return offset;
}

/** Columna en la que está una posición de la fila (cuenta los | que tiene delante) */
export function columnAt(line: string, offset: number): number {
  const before = line.slice(0, offset);
  const pipes = (before.match(/(?<!\\)\|/g) ?? []).length;
  return Math.max(0, pipes - 1);
}

export interface TableMove {
  /** Las líneas nuevas de la tabla (alineadas, quizá con una fila más) */
  lines: string[];
  row: number;
  col: number;
  /** Desde el principio de la tabla: inicio y fin del contenido de la celda destino */
  from: number;
  to: number;
}

/**
 * Tab / Mayús+Tab dentro de una tabla: alinea la tabla y calcula la celda siguiente o anterior
 * (saltando la fila separadora). Tab en la última celda añade una fila.
 */
export function moveInTable(lines: string[], row: number, col: number, dir: 1 | -1): TableMove {
  let { lines: formatted, widths } = formatTable(lines);
  const cols = widths.length;
  let r = row;
  let c = Math.min(col, cols - 1) + dir;
  if (c >= cols) {
    c = 0;
    r++;
  } else if (c < 0) {
    c = cols - 1;
    r--;
  }
  if (r === 1) {
    r += dir;
  }
  if (r < 0) {
    r = 0;
    c = 0;
  }
  if (r >= formatted.length) {
    formatted = [...formatted, `| ${widths.map((w) => ''.padEnd(w)).join(' | ')} |`];
    r = formatted.length - 1;
    c = 0;
  }
  const lineStart = formatted.slice(0, r).reduce((sum, l) => sum + l.length + 1, 0);
  const start = cellOffset(widths, c);
  const content = splitRow(formatted[r])[c] ?? '';
  return {
    lines: formatted,
    row: r,
    col: c,
    from: lineStart + start,
    to: lineStart + start + content.length,
  };
}
