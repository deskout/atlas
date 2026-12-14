import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../components/icon/icon.component';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog.component';
import { ToastsComponent } from '../../components/toasts/toasts.component';
import { WorkspaceSwitcherComponent } from '../../../workspaces/components/workspace-switcher/workspace-switcher.component';
import { WorkspacesService } from '../../../workspaces/service/workspaces.service';
import { ReminderFormComponent } from '../../../reminders/components/reminder-form/reminder-form.component';
import { RemindersPanelComponent } from '../../../reminders/components/reminders-panel/reminders-panel.component';
import { RemindersService } from '../../../reminders/service/reminders.service';
import { BRAIN_SECTIONS, Section, TEAM_SECTIONS, WORK_SECTIONS } from '../../navigation/sections';

const COLLAPSED_KEY = 'atlas.sidebar.collapsed';

/** Puente con Atlas.app (mac/Atlas.swift); no existe si Atlas se abre en un navegador */
interface AtlasAppBridge {
  postMessage(message: string): void;
}
function atlasApp(): AtlasAppBridge | undefined {
  return (window as { webkit?: { messageHandlers?: { atlas?: AtlasAppBridge } } }).webkit
    ?.messageHandlers?.atlas;
}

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
    RemindersPanelComponent,
    ReminderFormComponent,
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

  /** Solo dentro de Atlas.app: es la app la que busca, pregunta y se actualiza */
  canUpdate = !!atlasApp();

  bellTitle = computed(() => {
    const n = this.reminders.due().length;
    return n ? `Recordatorios (${n} pendiente${n === 1 ? '' : 's'})` : 'Recordatorios';
  });

  constructor(
    private router: Router,
    private workspaces: WorkspacesService,
    public reminders: RemindersService,
  ) {}

  ngOnInit(): void {
    this.workspaces.refresh();
    this.reminders.start();
  }

  toggleReminders(): void {
    this.reminders.panelOpen.update((open) => !open);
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

  /** Lo mismo que al abrir la app: busca actualizaciones y, si las hay, pregunta si actualizar */
  checkUpdates(): void {
    atlasApp()?.postMessage('actualizar');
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
