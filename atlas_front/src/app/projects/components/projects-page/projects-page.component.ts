import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { SpotlightDirective } from '../../../@core/directives/spotlight.directive';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { daysUntil } from '../../../@core/utils/dates';
import { fmtDate, fmtNumber } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { PROJECT_STATUS_LABELS, Project, ProjectStatus } from '../../model/project';
import { ProjectsService } from '../../service/projects.service';
import { ProjectFormComponent } from '../project-form/project-form.component';

type Filter = 'ALL' | ProjectStatus;

@Component({
  selector: 'app-projects-page',
  imports: [IconComponent, PageHeaderComponent, SpotlightDirective, ProjectFormComponent],
  templateUrl: './projects-page.component.html',
  styleUrl: './projects-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsPageComponent implements OnInit {
  projects = signal<Project[]>([]);
  loaded = signal(false);
  filter = signal<Filter>('ACTIVE');
  editing = signal<Project | null | undefined>(undefined);

  filters = [...Object.entries(PROJECT_STATUS_LABELS), ['ALL', 'Todos']] as [Filter, string][];
  statusLabels = PROJECT_STATUS_LABELS;
  fmtNumber = fmtNumber;
  fmtDate = fmtDate;

  visible = computed(() =>
    this.projects().filter((p) => this.filter() === 'ALL' || p.status === this.filter()),
  );

  constructor(
    private service: ProjectsService,
    private router: Router,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.getAll().subscribe((p) => {
      this.projects.set(p);
      this.loaded.set(true);
    });
  }

  progress(p: Project): number {
    const total = (p.openTasks ?? 0) + (p.doneTasks ?? 0);
    return total ? Math.round(((p.doneTasks ?? 0) / total) * 100) : 0;
  }

  late(p: Project): boolean {
    return !!p.endDate && p.status !== 'CLOSED' && daysUntil(p.endDate) < 0;
  }

  open(p: Project): void {
    this.router.navigate(['/tareas'], { queryParams: { proyecto: p.id } });
  }

  onSaved(): void {
    this.editing.set(undefined);
    this.toasts.success('Proyecto guardado.');
    this.load();
  }

  async remove(p: Project): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: `¿Borrar ${p.code}?`,
      message: 'Se borran también todas sus tareas.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(p.id!).subscribe({
        next: () => {
          this.editing.set(undefined);
          this.load();
        },
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
