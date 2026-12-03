import { renderMarkdown } from '../../brain/markdown/markdown';

export interface DocsPdfInfo {
  code: string;
  name: string;
  /** Fecha de la última edición (ISO), si la hay */
  updatedAt: string | null;
}

/**
 * Estilo del Markdown en papel: misma estructura que la vista de lectura (markdown.css),
 * pero en claro y con saltos de página cuidados.
 */
const PRINT_CSS = `
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 10.5pt;
  line-height: 1.6;
  color: #1f2333;
}
.cover { margin-bottom: 22pt; padding-bottom: 12pt; border-bottom: 2px solid #8b5cf6; }
.cover .code {
  display: inline-block; padding: 3pt 9pt; border-radius: 6pt;
  background: #ede9fe; color: #6d28d9; font-weight: 750; font-size: 11pt; letter-spacing: 0.03em;
}
.cover h1 { margin: 8pt 0 2pt; font-size: 22pt; letter-spacing: -0.01em; color: #111321; }
.cover .sub { color: #6b6f85; font-size: 9.5pt; }
.toc { margin: 0 0 24pt; padding: 12pt 16pt; border-radius: 8pt; background: #f6f5fb; break-inside: avoid; }
.toc h2 { margin: 0 0 6pt; font-size: 9pt; text-transform: uppercase; letter-spacing: 0.08em; color: #6b6f85; }
.toc ul { margin: 0; padding: 0; list-style: none; }
.toc li { margin: 2pt 0; }
.toc li.l2 { padding-left: 14pt; }
.toc li.l3 { padding-left: 28pt; font-size: 9.5pt; }
.toc a { color: #1f2333; text-decoration: none; }
.toc li.l1 a { font-weight: 650; }

.markdown-body { overflow-wrap: anywhere; }
.markdown-body > :first-child { margin-top: 0; }
.markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4 {
  margin: 1.4em 0 0.5em; color: #111321; line-height: 1.3;
  break-after: avoid; page-break-after: avoid;
}
.markdown-body h1 { font-size: 1.6em; padding-bottom: 0.2em; border-bottom: 1px solid #e3e1ee; }
.markdown-body h2 { font-size: 1.3em; }
.markdown-body h3 { font-size: 1.12em; }
.markdown-body p, .markdown-body ul, .markdown-body ol, .markdown-body blockquote,
.markdown-body pre, .markdown-body table { margin: 0 0 0.9em; }
.markdown-body p { orphans: 3; widows: 3; }
.markdown-body ul, .markdown-body ol { padding-left: 1.4em; }
.markdown-body li::marker { color: #7c3aed; }
.markdown-body li:has(> input.task) { list-style: none; margin-left: -1.4em; }
.markdown-body input.task {
  appearance: none; display: inline-grid; place-content: center;
  width: 11pt; height: 11pt; margin: 0 6pt 0 0; vertical-align: -2pt;
  border-radius: 3pt; border: 1.2pt solid #a5a8bb; background: #fff;
}
.markdown-body input.task:checked { background: #7c3aed; border-color: #7c3aed; }
.markdown-body input.task:checked::after {
  content: ''; width: 6pt; height: 3.5pt; margin-top: -1.5pt;
  border-left: 1.5pt solid #fff; border-bottom: 1.5pt solid #fff; transform: rotate(-45deg);
}
.markdown-body li:has(> input.task:checked) { color: #8a8ea3; text-decoration: line-through; }
.markdown-body strong { color: #111321; }
.markdown-body a { color: #0369a1; text-decoration: underline; text-decoration-color: #7dd3fc; }
.markdown-body a.wikilink { color: #6d28d9; text-decoration: none; font-weight: 550; }
.markdown-body blockquote {
  padding: 2pt 0 2pt 12pt; border-left: 3px solid #8b5cf6; color: #50546a; break-inside: avoid;
}
.markdown-body code {
  padding: 1pt 4pt; border-radius: 4pt; background: #f3f0fb; color: #a21caf;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em;
}
.markdown-body pre {
  padding: 10pt 12pt; border-radius: 6pt; border: 1px solid #e3e1ee; background: #f8f7fc;
  white-space: pre-wrap; break-inside: avoid;
}
.markdown-body pre code { padding: 0; background: none; color: #1f2333; }
.markdown-body hr { height: 1px; margin: 1.6em 0; border: 0; background: #e3e1ee; }
.markdown-body table { width: auto; max-width: 100%; border-collapse: collapse; font-size: 0.95em; }
.markdown-body thead { display: table-header-group; }
.markdown-body tr { break-inside: avoid; }
.markdown-body th, .markdown-body td { padding: 4pt 9pt; border: 1px solid #d6d4e3; }
.markdown-body th { background: #efedf7; font-weight: 650; }
.markdown-body th:not([align]), .markdown-body td:not([align]) { text-align: left; }
.markdown-body tbody tr:nth-child(even) td { background: #faf9fd; }
.markdown-body img { display: block; max-width: 100%; margin: 0.6em 0; border-radius: 6pt; break-inside: avoid; }
`;

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

function fmtLong(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Espera a que carguen las imágenes (con un tope) para que no salgan en blanco */
function imagesReady(doc: Document, timeout = 5000): Promise<void> {
  const pending = Array.from(doc.images).filter((img) => !img.complete);
  if (!pending.length) {
    return Promise.resolve();
  }
  const all = Promise.all(
    pending.map(
      (img) =>
        new Promise<void>((done) => {
          img.addEventListener('load', () => done(), { once: true });
          img.addEventListener('error', () => done(), { once: true });
        }),
    ),
  ).then(() => undefined);
  return Promise.race([all, new Promise<void>((done) => setTimeout(done, timeout))]);
}

/**
 * Exporta la documentación a PDF con el diálogo de impresión del navegador
 * ("Guardar como PDF"): el texto se puede seleccionar y los enlaces del índice funcionan.
 */
export async function exportDocsToPdf(content: string, info: DocsPdfInfo): Promise<void> {
  const body = renderMarkdown(content, { resolve: () => null });
  const title = `${info.code} · ${info.name} · Documentación`;
  const sub = [
    'Documentación',
    info.updatedAt ? `actualizada el ${fmtLong(info.updatedAt)}` : null,
    `exportada el ${fmtLong(new Date().toISOString())}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
  });
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>${PRINT_CSS}</style></head><body>
<header class="cover"><span class="code">${escapeHtml(info.code)}</span><h1>${escapeHtml(info.name)}</h1><div class="sub">${escapeHtml(sub)}</div></header>
<nav class="toc" hidden><h2>Índice</h2><ul></ul></nav>
<main class="markdown-body">${body}</main></body></html>`);
  doc.close();

  // Índice con enlaces a cada título (Chrome y Safari los conservan en el PDF)
  const headings = Array.from(doc.querySelectorAll<HTMLElement>('main h1, main h2, main h3'));
  if (headings.length > 1) {
    const list = doc.querySelector('.toc ul')!;
    headings.forEach((h, i) => {
      h.id = `s${i + 1}`;
      const li = doc.createElement('li');
      li.className = `l${h.tagName[1]}`;
      const a = doc.createElement('a');
      a.href = `#${h.id}`;
      a.textContent = h.textContent ?? '';
      li.appendChild(a);
      list.appendChild(li);
    });
    doc.querySelector<HTMLElement>('.toc')!.hidden = false;
  }
  doc.querySelectorAll<HTMLInputElement>('input.task').forEach((box) => (box.disabled = true));

  await imagesReady(doc);

  // El nombre que propone el diálogo sale del título de la página principal
  const previousTitle = document.title;
  document.title = title;
  const cleanup = () => {
    document.title = previousTitle;
    iframe.remove();
  };
  iframe.contentWindow!.addEventListener('afterprint', () => setTimeout(cleanup, 0), {
    once: true,
  });
  iframe.contentWindow!.focus();
  iframe.contentWindow!.print();
  // Por si el navegador no avisa del afterprint
  setTimeout(() => iframe.isConnected && cleanup(), 60_000);
}
