import { ChangeDetectionStrategy, Component, DestroyRef, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtDate } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { MarkdownViewComponent } from '../../../brain/components/markdown-view/markdown-view.component';
import { PersonFormComponent } from '../../../people/components/person-form/person-form.component';
import { Person, PersonGroup } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import { Project } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  APP_STATUS_BADGE,
  APP_STATUS_LABELS,
  AppEnvironment,
  Application,
  CRITICALITY_LABELS,
  ENVIRONMENTS,
  EnvName,
  INTEGRATION_LABELS,
  KIND_LABELS,
  TECH_LAYERS,
  TechLayer,
  isUrl,
  techLabel,
} from '../../model/application';
import { ApplicationsService } from '../../service/applications.service';
import { ApplicationDocsComponent } from '../application-docs/application-docs.component';

interface EnvRow {
  label: string;
  value: string;
  /** Se puede copiar con un clic (servidores, rutas…) */
  copy?: boolean;
  /** Texto del enlace en vez de la URL entera (las de Kibana son larguísimas) */
  text?: string;
}

@Component({
  selector: 'app-application-detail',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    IconComponent,
    MarkdownViewComponent,
    ApplicationDocsComponent,
    PersonFormComponent,
  ],
  templateUrl: './application-detail.component.html',
  styleUrl: './application-detail.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationDetailComponent {
  app = signal<Application | null>(null);
  projects = signal<Project[]>([]);
  env = signal<EnvName>('PRO');
  /** ?vista=documentacion: se ve la documentación en lugar de la ficha */
  showDocs = signal(false);

  environments = ENVIRONMENTS;
  statusLabels = APP_STATUS_LABELS;
  statusBadge = APP_STATUS_BADGE;
  kindLabels = KIND_LABELS;
  criticalityLabels = CRITICALITY_LABELS;
  integrationLabels = INTEGRATION_LABELS;
  techLabel = techLabel;
  techLayers = TECH_LAYERS;
  isUrl = isUrl;
  noLinks = () => null;

  /** Equipo (también inactivas) y grupo «Clientes», para abrir la ficha de los responsables */
  people = signal<Person[]>([]);
  clients = signal<Person[]>([]);
  groups = signal<PersonGroup[]>([]);
  /** Ficha de solo lectura abierta */
  viewing = signal<Person | null>(null);

  techOwner = computed(() => this.findPerson(this.people(), (p) => p.id === this.app()?.techOwnerId));
  businessOwner = computed(() => this.findPerson(this.people(), (p) => p.id === this.app()?.businessOwnerId));
  /** El Product Owner se guarda por nombre: se busca en Clientes */
  productOwnerPerson = computed(() => {
    const name = this.app()?.productOwner?.trim().toLowerCase();
    return name ? this.findPerson(this.clients(), (p) => p.name.trim().toLowerCase() === name) : null;
  });

  private findPerson(list: Person[], match: (p: Person) => boolean): Person | null {
    return list.find(match) ?? null;
  }

  hasLayer(a: Application, layer: TechLayer): boolean {
    return a.technologies.some((t) => t.layer === layer);
  }

  appProjects = computed(() => {
    const ids = this.app()?.projectIds ?? [];
    return this.projects().filter((p) => ids.includes(p.id!));
  });

  current = computed<AppEnvironment | null>(
    () => this.app()?.environments.find((e) => e.env === this.env()) ?? null,
  );

  /** Datos del entorno elegido, por bloques; solo lo que tiene valor */
  envBlocks = computed(() => {
    const e = this.current();
    const a = this.app();
    if (!e || !a) {
      return [];
    }
    const blocks: { title: string; rows: EnvRow[] }[] = [
      {
        title: 'URLs',
        rows: [
          { label: 'Front', value: e.frontUrl },
          { label: 'API', value: e.apiUrl },
          { label: 'Swagger / docs', value: e.docsUrl },
          { label: 'Logs', value: e.logsPath, copy: true, text: `${a.code} en Kibana` },
        ],
      },
      {
        title: 'Base de datos',
        rows: [
          { label: 'Motor', value: e.dbEngine },
          { label: 'Servidor', value: e.dbHost, copy: true },
          { label: 'BD', value: e.dbName, copy: true },
          { label: 'Esquema', value: e.dbSchema, copy: true },
        ],
      },
      {
        title: 'Despliegue',
        rows: [
          { label: 'Versión', value: e.version },
          {
            label: 'Ruta de despliegue',
            value: e.deployPath,
            copy: true,
            text: a.cloud ? 'Despliegue en ITNow' : undefined,
          },
          { label: 'Último despliegue', value: fmtDate(e.lastDeploy) },
        ],
      },
    ];
    return blocks
      .map((b) => ({ ...b, rows: b.rows.filter((r) => r.value) }))
      .filter((b) => b.rows.length);
  });

  constructor(
    route: ActivatedRoute,
    destroyRef: DestroyRef,
    private service: ApplicationsService,
    private projectsService: ProjectsService,
    private router: Router,
    private dialogs: DialogService,
    private toasts: ToastService,
    peopleService: PeopleService,
  ) {
    this.projectsService.getAll().subscribe((p) => this.projects.set(p));
    peopleService.getAll(true).subscribe((p) => this.people.set(p));
    peopleService.getGroups().subscribe((groups) => {
      this.groups.set(groups);
      const clients = groups.find((g) => g.name.trim().toLowerCase() === 'clientes');
      if (clients) {
        peopleService.getAll(true, clients).subscribe((p) => this.clients.set(p));
      }
    });
    // Saltar de una aplicación a otra (integraciones) reutiliza el componente
    route.paramMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((params) => {
      this.load(Number(params.get('id')));
    });
    route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((params) => {
      this.showDocs.set(params.get('vista') === 'documentacion');
    });
  }

  private load(id: number): void {
    this.service.getById(id).subscribe({
      next: (a) => {
        this.app.set(a);
        // Se abre por PRO; si PRO no tiene datos, por el primero que tenga
        const has = (n: EnvName) => a.environments.some((e) => e.env === n);
        this.env.set(has('PRO') ? 'PRO' : (a.environments[0]?.env ?? 'PRO'));
      },
      error: (err) => {
        this.toasts.error(errorMessage(err));
        this.router.navigate(['/aplicaciones']);
      },
    });
  }

  hasEnv(n: EnvName): boolean {
    return !!this.app()?.environments.some((e) => e.env === n);
  }

  async copy(value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.toasts.success('Copiado.');
    } catch {
      this.toasts.error('No se ha podido copiar.');
    }
  }

  async remove(): Promise<void> {
    const a = this.app()!;
    const ok = await this.dialogs.confirm({
      title: `¿Borrar ${a.code}?`,
      message: 'Se borra la ficha entera, también sus integraciones con otras aplicaciones.',
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.delete(a.id!).subscribe({
        next: () => {
          this.toasts.success('Aplicación borrada.');
          this.router.navigate(['/aplicaciones']);
        },
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
