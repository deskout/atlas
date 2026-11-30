import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface Tab {
  path: string;
  label: string;
}

/** Pestañas de una sección que son rutas (Calendario | Festivos…), con el aspecto de .segmented */
@Component({
  selector: 'app-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="segmented">
      @for (tab of tabs(); track tab.path) {
        <a class="tab" [routerLink]="tab.path" routerLinkActive="active">{{ tab.label }}</a>
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 20px;
    }

    .tab {
      display: inline-flex;
      align-items: center;
      height: 30px;
      padding: 0 14px;
      border-radius: 9px;
      color: var(--color-text-muted);
      font-size: 13.5px;
      font-weight: 550;
      transition:
        background 0.25s var(--ease-out),
        color 0.25s var(--ease-out);
    }

    .tab:hover {
      color: var(--color-text);
    }

    .tab.active {
      background: var(--color-surface-hover);
      color: var(--color-text);
      box-shadow: var(--shadow-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabsComponent {
  tabs = input.required<Tab[]>();
}
