import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';
import { buildTable, columnAt, formatTable, isTable, moveInTable, splitRow } from './tables';

describe('tablas', () => {
  it('crea una tabla Markdown válida que se pinta como <table>', () => {
    const md = buildTable(2, 3);
    expect(md.split('\n')).toEqual([
      '| Columna 1 | Columna 2 | Columna 3 |',
      '| --------- | --------- | --------- |',
      '|           |           |           |',
      '|           |           |           |',
    ]);
    const html = renderMarkdown(md, { resolve: () => null });
    expect(html).toContain('<table>');
    expect(html).toContain('<th>Columna 1</th>');
  });

  it('alinea columnas, completa celdas y conserva la alineación del separador', () => {
    const { lines } = formatTable(['| a | bbbbb |', '|:-|-:|', '| ccc |']);
    expect(lines).toEqual(['| a   | bbbbb |', '| :-- | ----: |', '| ccc |       |']);
  });

  it('separa celdas respetando \\|', () => {
    expect(splitRow('| a \\| b | c |')).toEqual(['a \\| b', 'c']);
    expect(isTable(['| a |', '| - |'])).toBe(true);
    expect(isTable(['| a |', '| b |'])).toBe(false);
  });

  it('sabe en qué columna está el cursor', () => {
    expect(columnAt('| a | b | c |', 2)).toBe(0);
    expect(columnAt('| a | b | c |', 6)).toBe(1);
  });

  it('Tab salta a la siguiente celda, se salta el separador y añade fila al final', () => {
    const table = ['| a | b |', '| - | - |', '| c | d |'];
    const next = moveInTable(table, 0, 1, 1);
    expect([next.row, next.col]).toEqual([2, 0]);
    expect(next.lines.join('\n').slice(next.from, next.to)).toBe('c');

    const last = moveInTable(table, 2, 1, 1);
    expect(last.lines).toHaveLength(4);
    expect([last.row, last.col]).toEqual([3, 0]);

    const back = moveInTable(table, 2, 0, -1);
    expect([back.row, back.col]).toEqual([0, 1]);
    expect(back.lines.join('\n').slice(back.from, back.to)).toBe('b');
  });
});
