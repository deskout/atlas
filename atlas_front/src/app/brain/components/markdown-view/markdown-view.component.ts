import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { renderMarkdown, stripFrontMatter } from '../../markdown/markdown';

/** Vista de lectura de una nota. Los [[enlaces]] y las casillas son interactivos. */
@Component({
  selector: 'app-markdown-view',
  template: `
    @if (stripped().trim()) {
      <div
        class="markdown-body"
        [innerHTML]="html()"
        (click)="onClick($event)"
        (keydown.enter)="onClick($event)"
        (change)="onChange($event)"
      ></div>
    } @else {
      <div class="markdown-body empty">{{ emptyText() }}</div>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .empty {
      color: var(--color-text-faint);
      font-style: italic;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownViewComponent {
  content = input.required<string>();
  /** Ruta de la nota a la que apunta un [[enlace]], o null si no existe */
  resolve = input.required<(target: string) => string | null>();
  emptyText = input('Esta nota está vacía.');

  /** Clic en un [[enlace]] a una nota que existe */
  openPath = output<string>();
  /** Clic en un [[enlace]] a una nota que no existe */
  createMissing = output<string>();
  taskToggle = output<number>();

  stripped = computed(() => stripFrontMatter(this.content()));

  html = computed<SafeHtml>(() =>
    // renderMarkdown ya pasa el HTML por DOMPurify, así que es seguro marcarlo como confiable
    this.sanitizer.bypassSecurityTrustHtml(
      renderMarkdown(this.content(), { resolve: this.resolve() }),
    ),
  );

  constructor(private sanitizer: DomSanitizer) {}

  onClick(event: Event): void {
    const link = (event.target as HTMLElement).closest<HTMLElement>('a.wikilink');
    if (!link) {
      return;
    }
    event.preventDefault();
    if (link.dataset['path']) {
      this.openPath.emit(link.dataset['path']);
    } else if (link.dataset['target']) {
      this.createMissing.emit(link.dataset['target']);
    }
  }

  onChange(event: Event): void {
    const box = event.target as HTMLInputElement;
    if (box.classList.contains('task') && box.dataset['task'] != null) {
      this.taskToggle.emit(Number(box.dataset['task']));
    }
  }
}
