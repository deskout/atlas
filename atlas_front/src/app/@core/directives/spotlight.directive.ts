import { Directive, ElementRef } from '@angular/core';

/**
 * Escribe la posición del puntero (relativa al elemento) en las variables CSS
 * --mx/--my. La clase .card de styles.css las usa para el halo que sigue al ratón.
 */
@Directive({
  selector: '[appSpotlight]',
  host: { '(pointermove)': 'onPointerMove($event)' },
})
export class SpotlightDirective {
  constructor(private el: ElementRef<HTMLElement>) {}

  onPointerMove(event: PointerEvent): void {
    const rect = this.el.nativeElement.getBoundingClientRect();
    this.el.nativeElement.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    this.el.nativeElement.style.setProperty('--my', `${event.clientY - rect.top}px`);
  }
}
