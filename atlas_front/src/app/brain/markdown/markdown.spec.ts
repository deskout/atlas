import { describe, expect, it } from 'vitest';
import { renderMarkdown, resolveLink, stripFrontMatter, toggleTask } from './markdown';

const notes = [
  { name: 'Git', path: 'Común/Git.md' },
  { name: 'Despliegue', path: 'Proyectos/API/Despliegue.md' },
  { name: 'Despliegue', path: 'Proyectos/WEB/Despliegue.md' },
];

describe('resolveLink', () => {
  it('busca por nombre sin distinguir mayúsculas y prefiere la misma carpeta', () => {
    expect(resolveLink('git', notes, 'Proyectos/API')).toBe('Común/Git.md');
    expect(resolveLink('Despliegue', notes, 'Proyectos/WEB')).toBe('Proyectos/WEB/Despliegue.md');
    expect(resolveLink('Despliegue#Pasos', notes, 'Proyectos/API')).toBe(
      'Proyectos/API/Despliegue.md',
    );
  });

  it('admite rutas y devuelve null si no existe', () => {
    expect(resolveLink('WEB/Despliegue', notes, 'Común')).toBe('Proyectos/WEB/Despliegue.md');
    expect(resolveLink('Nada', notes, 'Común')).toBeNull();
  });
});

describe('renderMarkdown', () => {
  it('pinta los enlaces existentes y los que faltan, y oculta el front matter', () => {
    const html = renderMarkdown('---\ntags: [a]\n---\nVer [[Git]] y [[Otra|esa]]', {
      resolve: (t) => (t === 'Git' ? 'Común/Git.md' : null),
    });
    expect(html).not.toContain('tags');
    expect(html).toContain('data-path="Común/Git.md"');
    expect(html).toContain('class="wikilink missing"');
    expect(html).toContain('>esa</a>');
  });

  it('limpia el HTML peligroso', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)">', { resolve: () => null });
    expect(html).not.toContain('onerror');
  });
});

describe('toggleTask', () => {
  it('marca la casilla indicada sin tocar el front matter ni el código', () => {
    const md = '---\na: 1\n---\n```\n- [ ] no\n```\n- [ ] uno\n- [x] dos';
    expect(toggleTask(md, 0)).toBe('---\na: 1\n---\n```\n- [ ] no\n```\n- [x] uno\n- [x] dos');
    expect(toggleTask(md, 1)).toBe('---\na: 1\n---\n```\n- [ ] no\n```\n- [ ] uno\n- [ ] dos');
  });

  it('stripFrontMatter solo quita la cabecera inicial', () => {
    expect(stripFrontMatter('hola\n---\nx\n---')).toBe('hola\n---\nx\n---');
  });
});
