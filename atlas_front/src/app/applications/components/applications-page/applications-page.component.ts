import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { SpotlightDirective } from '../../../@core/directives/spotlight.directive';
import { fmtDate } from '../../../@core/utils/format';
import { Project } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  APP_STATUS_BADGE,
  APP_STATUS_LABELS,
  Application,
  ApplicationStatus,
  CRITICALITY_LABELS,
  KIND_LABELS,
  techLabel,
} from '../../model/application';
import { ApplicationsService } from '../../service/applications.service';

type Filter = 'LIVE' | ApplicationStatus | 'ALL';

@Component({
  selector: 'app-applications-page',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, SpotlightDirective],
  templateUrl: './applications-page.component.html',
  styleUrl: './applications-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationsPageComponent implements OnInit {
  apps = signal<Application[]>([]);
  projects = signal<Project[]>([]);
  loaded = signal(false);

  filter = signal<Filter>('LIVE');
  query = signal('');
  projectId = signal<number | null>(null);

  filters: [Filter, string][] = [
    ['LIVE', 'En uso'],
    ['DEVELOPMENT', 'En desarrollo'],
    ['DEPRECATED', 'Obsoletas'],
    ['RETIRED', 'Retiradas'],
    ['ALL', 'Todas'],
  ];
  statusLabels = APP_STATUS_LABELS;
  statusBadge = APP_STATUS_BADGE;
  kindLabels = KIND_LABELS;
  criticalityLabels = CRITICALITY_LABELS;
  techLabel = techLabel;

  visible = computed(() => {
    const q = normalize(this.query().trim());
    const f = this.filter();
    const project = this.projectId();
    return this.apps().filter((a) => {
      if (f === 'LIVE' && a.status !== 'ACTIVE' && a.status !== 'MAINTENANCE') {
        return false;
      }
      if (f !== 'LIVE' && f !== 'ALL' && a.status !== f) {
        return false;
      }
      if (project !== null && !a.projectIds.includes(project)) {
        return false;
      }
      return !q || normalize(this.searchText(a)).includes(q);
    });
  });

  constructor(
    private service: ApplicationsService,
    private projectsService: ProjectsService,
    private router: Router,
    route: ActivatedRoute,
  ) {
    const p = route.snapshot.queryParamMap.get('proyecto');
    if (p) {
      this.projectId.set(Number(p));
      this.filter.set('ALL');
    }
  }

  ngOnInit(): void {
    this.projectsService.getAll().subscribe((p) => this.projects.set(p));
    this.service.getAll().subscribe((a) => {
      this.apps.set(a);
      this.loaded.set(true);
    });
  }

  /** Lo que se busca: nombre, código, área, tecnologías, servidores y URLs */
  private searchText(a: Application): string {
    return [
      a.code,
      a.name,
      a.description,
      a.businessArea,
      a.physicalApp,
      a.frontPhysicalApp,
      a.physicalAppName,
      a.frontPhysicalAppName,
      a.businessApp,
      a.businessAppName,
      a.productOwner,
      ...a.technologies.map(techLabel),
      ...a.environments.flatMap((e) => [e.frontUrl, e.apiUrl, e.dbHost, e.dbName]),
    ].join(' ');
  }

  fmtDate = fmtDate;

  /** Fecha del último despliegue en PRO (yyyy-MM-dd), o null si no la tiene */
  proDeploy(a: Application): string | null {
    return a.environments.find((e) => e.env === 'PRO')?.lastDeploy ?? null;
  }

  /** "Último despliegue en PRE: 01/12/2026": el más reciente de cualquier entorno */
  lastDeployTitle(a: Application): string {
    let last: { env: string; date: string } | null = null;
    for (const e of a.environments) {
      // yyyy-MM-dd: se comparan bien como texto
      if (e.lastDeploy && (!last || e.lastDeploy > last.date)) {
        last = { env: e.env, date: e.lastDeploy };
      }
    }
    return last ? `Último despliegue en ${last.env}: ${fmtDate(last.date)}` : '';
  }

  proUrl(a: Application): string | null {
    const pro = a.environments.find((e) => e.env === 'PRO');
    return pro?.frontUrl || pro?.apiUrl || null;
  }

  open(a: Application): void {
    this.router.navigate(['/aplicaciones', a.id]);
  }
}

/** Sin mayúsculas ni tildes */
function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
