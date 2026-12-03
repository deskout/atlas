import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { ToastService } from '../../../@core/services/toast.service';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import { Project } from '../../../projects/model/project';
import { ProjectsService } from '../../../projects/service/projects.service';
import {
  APP_STATUS_LABELS,
  AppEnvironment,
  Application,
  ApplicationKind,
  ApplicationStatus,
  CRITICALITY_LABELS,
  Criticality,
  ENVIRONMENTS,
  EnvName,
  INTEGRATION_LABELS,
  IntegrationKind,
  KIND_LABELS,
  TECH_LAYERS,
  TechLayer,
  emptyApplication,
  emptyEnvironment,
} from '../../model/application';
import { ApplicationsService } from '../../service/applications.service';

type FormTab = 'identidad' | 'tecnologias' | 'entornos' | 'links' | 'notas';

@Component({
  selector: 'app-application-form',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './application-form.component.html',
  styleUrl: './application-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationFormComponent implements OnInit {
  /** null mientras carga; al editar, una copia de la ficha */
  form = signal<Application | null>(null);
  /** Los cuatro entornos, tengan datos o no: los vacíos no se guardan */
  envs = signal<Record<EnvName, AppEnvironment> | null>(null);
  env = signal<EnvName>('DEV');

  /** Pestaña visible: la ficha se reparte en cinco para no ser una página kilométrica */
  tab = signal<FormTab>('identidad');
  tabs: [FormTab, string][] = [
    ['identidad', 'Identidad'],
    ['tecnologias', 'Tecnologías'],
    ['entornos', 'Entornos'],
    ['links', 'Links'],
    ['notas', 'Notas'],
  ];

  people = signal<Person[]>([]);
  projects = signal<Project[]>([]);
  others = signal<Application[]>([]);
  /** Personas del grupo «Clientes»; null si el grupo no existe, undefined mientras carga */
  clients = signal<Person[] | null | undefined>(undefined);

  /** Los del grupo Clientes y, si ya tenía uno que ya no está, también ese (para no perderlo) */
  productOwners = computed(() => {
    const names = (this.clients() ?? []).map((p) => p.name);
    const current = this.form()?.productOwner;
    return current && !names.includes(current) ? [current, ...names] : names;
  });

  submitting = signal(false);
  error = signal('');

  id: number | null;

  kinds = Object.entries(KIND_LABELS) as [ApplicationKind, string][];
  statuses = Object.entries(APP_STATUS_LABELS) as [ApplicationStatus, string][];
  criticalities = Object.entries(CRITICALITY_LABELS) as [Criticality, string][];
  integrationKinds = Object.entries(INTEGRATION_LABELS) as [IntegrationKind, string][];
  environments = ENVIRONMENTS;
  techLayers = TECH_LAYERS;

  /** Aplicaciones con las que se puede integrar: todas menos ella misma */
  targets = computed(() => this.others().filter((a) => a.id !== this.id));

  constructor(
    route: ActivatedRoute,
    private service: ApplicationsService,
    private peopleService: PeopleService,
    private projectsService: ProjectsService,
    private router: Router,
    private toasts: ToastService,
  ) {
    const id = route.snapshot.paramMap.get('id');
    this.id = id ? Number(id) : null;
  }

  ngOnInit(): void {
    this.peopleService.getAll().subscribe((p) => this.people.set(p));
    this.peopleService.getGroups().subscribe((groups) => {
      const group = groups.find((g) => g.name.trim().toLowerCase() === 'clientes');
      if (!group) {
        this.clients.set(null);
        return;
      }
      this.peopleService.getAll(false, group).subscribe((p) => this.clients.set(p));
    });
    this.projectsService.getAll().subscribe((p) => this.projects.set(p));
    this.service.getAll().subscribe((a) => this.others.set(a));
    if (this.id === null) {
      this.start(emptyApplication());
    } else {
      this.service.getById(this.id).subscribe({
        next: (a) => this.start(structuredClone(a)),
        error: (err) => {
          this.toasts.error(errorMessage(err));
          this.router.navigate(['/aplicaciones']);
        },
      });
    }
  }

  private start(a: Application): void {
    const envs = {} as Record<EnvName, AppEnvironment>;
    for (const n of ENVIRONMENTS) {
      envs[n] = a.environments.find((e) => e.env === n) ?? emptyEnvironment(n);
    }
    this.envs.set(envs);
    this.env.set(
      a.environments.find((e) => e.env === 'PRO') ? 'PRO' : (a.environments[0]?.env ?? 'DEV'),
    );
    this.form.set(a);
  }

  /** Lo que no se ve no cuenta: en cloud no hay servidor */
  hasData(n: EnvName): boolean {
    const e = this.envs()?.[n];
    const hidden = this.hiddenEnvFields();
    return (
      !!e &&
      Object.entries(e).some(
        ([k, v]) => k !== 'env' && !hidden.has(k) && !!v && String(v).trim() !== '',
      )
    );
  }

  private hiddenEnvFields(): Set<string> {
    const f = this.form();
    const hidden = new Set<string>();
    if (f?.cloud) {
      ['host', 'ip', 'port'].forEach((k) => hidden.add(k));
    }
    return hidden;
  }

  /** Entorno cuyo «último despliegue» se edita desde Identidad */
  deployEnv = signal<EnvName | null>(null);

  /** Solo los entornos con información */
  deployEnvs(): EnvName[] {
    return ENVIRONMENTS.filter((n) => this.hasData(n));
  }

  /** El elegido si sigue teniendo datos; si no, PRO o el último con datos */
  currentDeployEnv(): EnvName | null {
    const list = this.deployEnvs();
    const chosen = this.deployEnv();
    if (chosen && list.includes(chosen)) {
      return chosen;
    }
    return list.includes('PRO') ? 'PRO' : (list.at(-1) ?? null);
  }

  setLastDeploy(value: string): void {
    const n = this.currentDeployEnv();
    if (n) {
      this.envs()![n].lastDeploy = value || null;
    }
  }

  /** Copia los datos de otro entorno al actual (para no teclearlo todo dos veces) */
  copyFrom(from: EnvName): void {
    const envs = this.envs()!;
    envs[this.env()] = { ...structuredClone(envs[from]), env: this.env() };
    this.envs.set({ ...envs });
  }

  // ----- Proyectos -----

  hasProject(id: number): boolean {
    return this.form()!.projectIds.includes(id);
  }

  toggleProject(id: number): void {
    const f = this.form()!;
    f.projectIds = this.hasProject(id)
      ? f.projectIds.filter((p) => p !== id)
      : [...f.projectIds, id];
    this.form.set({ ...f });
  }

  // ----- Listas -----

  hasLayer(layer: TechLayer): boolean {
    return this.form()!.technologies.some((t) => t.layer === layer);
  }

  addTechnology(layer: TechLayer): void {
    this.form()!.technologies.push({ name: '', version: '', layer });
  }

  addLink(): void {
    this.form()!.links.push({ label: '', url: '' });
  }

  addIntegration(): void {
    const first = this.targets()[0];
    if (first) {
      this.form()!.outgoing.push({ otherId: first.id!, kind: 'REST', description: '' });
    }
  }

  removeAt<T>(list: T[], i: number): void {
    list.splice(i, 1);
  }

  // ----- Guardar -----

  canSave(): boolean {
    const f = this.form();
    return !!f && !!f.code.trim() && !!f.name.trim() && !this.submitting();
  }

  submit(): void {
    const f = this.form();
    if (!f || !this.canSave()) {
      return;
    }
    const data: Application = {
      ...f,
      code: f.code.trim().toUpperCase(),
      name: f.name.trim(),
      // Las filas a medias no se mandan
      technologies: f.technologies.filter((t) => t.name.trim()),
      links: f.links.filter((l) => l.label.trim() && l.url.trim()),
      environments: ENVIRONMENTS.filter((n) => this.hasData(n)).map((n) => {
        const e = { ...this.envs()![n] };
        if (f.cloud) {
          e.host = e.ip = e.port = '';
        }
        return e;
      }),
      incoming: undefined,
    };
    this.submitting.set(true);
    this.error.set('');
    (this.id === null ? this.service.create(data) : this.service.update(this.id, data)).subscribe({
      next: (saved) => {
        this.toasts.success('Aplicación guardada.');
        this.router.navigate(['/aplicaciones', saved.id]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }

  cancelLink(): (string | number)[] {
    return this.id === null ? ['/aplicaciones'] : ['/aplicaciones', this.id];
  }
}
