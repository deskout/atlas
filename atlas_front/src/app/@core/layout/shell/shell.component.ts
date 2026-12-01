import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../components/icon/icon.component';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog.component';
import { ToastsComponent } from '../../components/toasts/toasts.component';
import { WorkspaceSwitcherComponent } from '../../../workspaces/components/workspace-switcher/workspace-switcher.component';
import { WorkspacesService } from '../../../workspaces/service/workspaces.service';
import { BRAIN_SECTIONS, Section, TEAM_SECTIONS, WORK_SECTIONS } from '../../navigation/sections';

const COLLAPSED_KEY = 'atlas.sidebar.collapsed';

/**
 * Estructura común: barra lateral en escritorio, barra superior con las secciones en pantallas
 * estrechas, y el contenido en medio.
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    ConfirmDialogComponent,
    ToastsComponent,
    WorkspaceSwitcherComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.sidebar-collapsed]': 'collapsed()' },
})
export class ShellComponent implements OnInit {
  teamSections = TEAM_SECTIONS;
  workSections = WORK_SECTIONS;
  brainSections = BRAIN_SECTIONS;
  allSections = [...TEAM_SECTIONS, ...WORK_SECTIONS, ...BRAIN_SECTIONS];

  /** Barra lateral contraída: solo iconos, con separadores en lugar de los títulos de grupo */
  collapsed = signal(this.restoreCollapsed());

  constructor(
    private router: Router,
    private workspaces: WorkspacesService,
  ) {}

  ngOnInit(): void {
    this.workspaces.refresh();
  }

  toggleCollapsed(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // sin almacenamiento: no se recuerda el estado
    }
  }

  /** Activa también con las sub-pestañas (Festivos dentro de Ausencias…) */
  isActive(section: Section): boolean {
    return [section.path, ...(section.also ?? [])].some((p) => this.router.url.startsWith(p));
  }

  private restoreCollapsed(): boolean {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  }
}
