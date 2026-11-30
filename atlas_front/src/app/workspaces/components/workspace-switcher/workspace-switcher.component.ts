import { ChangeDetectionStrategy, Component, ElementRef, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { Workspace } from '../../model/workspace';
import { WorkspacesService } from '../../service/workspaces.service';

/** Selector del espacio abierto (barra lateral y barra superior en móvil) */
@Component({
  selector: 'app-workspace-switcher',
  imports: [IconComponent, RouterLink],
  templateUrl: './workspace-switcher.component.html',
  styleUrl: './workspace-switcher.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'open.set(false)',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class WorkspaceSwitcherComponent {
  /** Versión estrecha para la barra superior */
  compact = input(false);

  open = signal(false);
  switching = signal<number | null>(null);

  constructor(
    public workspaces: WorkspacesService,
    private host: ElementRef<HTMLElement>,
  ) {}

  /** Cierra al pulsar fuera (un fondo fijo no vale: las barras tienen backdrop-filter) */
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  choose(w: Workspace): void {
    if (w.current) {
      this.open.set(false);
      return;
    }
    this.switching.set(w.id);
    this.workspaces.open(w.id);
  }
}
