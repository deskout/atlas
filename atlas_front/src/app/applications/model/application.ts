export type ApplicationKind = 'WEB' | 'API' | 'BATCH' | 'MOBILE' | 'DESKTOP' | 'LIBRARY';
export type ApplicationStatus = 'DEVELOPMENT' | 'ACTIVE' | 'MAINTENANCE' | 'DEPRECATED' | 'RETIRED';
export type Criticality = 'HIGH' | 'MEDIUM' | 'LOW';
export type EnvName = 'DEV' | 'INT' | 'PRE' | 'PRO';
export type IntegrationKind = 'REST' | 'SOAP' | 'QUEUE' | 'DATABASE' | 'FILE' | 'OTHER';

export type TechLayer = 'BACK' | 'FRONT';

export interface Technology {
  name: string;
  version: string;
  layer: TechLayer;
}

export const TECH_LAYERS: { value: TechLayer; label: string }[] = [
  { value: 'BACK', label: 'Back' },
  { value: 'FRONT', label: 'Front' },
];

export interface AppLink {
  label: string;
  url: string;
}

/** Dónde y cómo está desplegada en un entorno */
export interface AppEnvironment {
  env: EnvName;
  frontUrl: string;
  apiUrl: string;
  /** Swagger / OpenAPI */
  docsUrl: string;
  deployPath: string;
  dbEngine: string;
  dbHost: string;
  dbName: string;
  dbSchema: string;
  logsPath: string;
  version: string;
  /** yyyy-MM-dd */
  lastDeploy: string | null;
  notes: string;
}

/** Integración con otra aplicación; otherId es siempre "la otra" */
export interface Integration {
  otherId: number;
  kind: IntegrationKind;
  description: string;
  otherCode?: string;
  otherName?: string;
}

export interface Application {
  id?: number;
  code: string;
  name: string;
  description: string;
  kind: ApplicationKind;
  status: ApplicationStatus;
  criticality: Criticality;
  businessArea: string;
  /** Código de la aplicación física; con back y front separados, el del back */
  physicalApp: string;
  /** Nombre de la aplicación física; con back y front separados, el del back */
  physicalAppName: string;
  /** Código y nombre de la aplicación física del front; vacíos con un solo proyecto */
  frontPhysicalApp: string;
  frontPhysicalAppName: string;
  businessApp: string;
  businessAppName: string;
  techOwnerId: number | null;
  businessOwnerId: number | null;
  /** Nombre de una persona del grupo «Clientes» (se guarda el nombre, no el id) */
  productOwner: string;
  /** En cloud: sin servidor propio (se despliega en ITNow) */
  cloud: boolean;
  /** Back y front en un mismo proyecto. Lo normal es que vayan separados */
  singleRepo: boolean;
  /** Con back y front separados, repoUrl, mainBranch y pipelineUrl son los del back */
  repoUrl: string;
  mainBranch: string;
  pipelineUrl: string;
  frontRepoUrl: string;
  frontMainBranch: string;
  frontPipelineUrl: string;
  /** Dónde están las credenciales, nunca las credenciales */
  credentialsLocation: string;
  /** Markdown */
  notes: string;
  projectIds: number[];
  technologies: Technology[];
  environments: AppEnvironment[];
  links: AppLink[];
  /** A las que llama esta */
  outgoing: Integration[];
  /** Solo lectura: las que la llaman */
  incoming?: Integration[];
  techOwnerName?: string | null;
  businessOwnerName?: string | null;
  /** Solo lectura: si tiene documentación (el texto se carga aparte) */
  hasDocumentation?: boolean;
  updatedAt?: string;
}

/** Documentación larga de una aplicación (Markdown) */
export interface AppDocumentation {
  content: string;
  /** null si nunca se ha escrito */
  updatedAt: string | null;
}

export const ENVIRONMENTS: EnvName[] = ['DEV', 'INT', 'PRE', 'PRO'];

export const KIND_LABELS: Record<ApplicationKind, string> = {
  WEB: 'Web',
  API: 'API',
  BATCH: 'Batch',
  MOBILE: 'Móvil',
  DESKTOP: 'Escritorio',
  LIBRARY: 'Librería',
};

export const APP_STATUS_LABELS: Record<ApplicationStatus, string> = {
  DEVELOPMENT: 'En desarrollo',
  ACTIVE: 'Activa',
  MAINTENANCE: 'Mantenimiento',
  DEPRECATED: 'Obsoleta',
  RETIRED: 'Retirada',
};

/** Clase de .badge para cada estado */
export const APP_STATUS_BADGE: Record<ApplicationStatus, string> = {
  DEVELOPMENT: 'info',
  ACTIVE: 'ok',
  MAINTENANCE: 'warn',
  DEPRECATED: 'danger',
  RETIRED: '',
};

export const CRITICALITY_LABELS: Record<Criticality, string> = {
  HIGH: 'Alta',
  MEDIUM: 'Media',
  LOW: 'Baja',
};

export const INTEGRATION_LABELS: Record<IntegrationKind, string> = {
  REST: 'REST',
  SOAP: 'SOAP',
  QUEUE: 'Cola / mensajería',
  DATABASE: 'BD compartida',
  FILE: 'Fichero',
  OTHER: 'Otra',
};

export function emptyEnvironment(env: EnvName): AppEnvironment {
  return {
    env,
    frontUrl: '',
    apiUrl: '',
    docsUrl: '',
    deployPath: '',
    dbEngine: '',
    dbHost: '',
    dbName: '',
    dbSchema: '',
    logsPath: '',
    version: '',
    lastDeploy: null,
    notes: '',
  };
}

export function emptyApplication(): Application {
  return {
    code: '',
    name: '',
    description: '',
    kind: 'WEB',
    status: 'ACTIVE',
    criticality: 'MEDIUM',
    businessArea: '',
    physicalApp: '',
    physicalAppName: '',
    frontPhysicalApp: '',
    frontPhysicalAppName: '',
    businessApp: '',
    businessAppName: '',
    techOwnerId: null,
    businessOwnerId: null,
    productOwner: '',
    cloud: false,
    singleRepo: false,
    repoUrl: '',
    mainBranch: '',
    pipelineUrl: '',
    frontRepoUrl: '',
    frontMainBranch: '',
    frontPipelineUrl: '',
    credentialsLocation: '',
    notes: '',
    projectIds: [],
    technologies: [],
    environments: [],
    links: [],
    outgoing: [],
  };
}

/** "Java 17" */
export function techLabel(t: Technology): string {
  return t.version ? `${t.name} ${t.version}` : t.name;
}

/** Solo http(s): lo demás (rutas, hosts sueltos) se enseña como texto */
export function isUrl(s: string | null | undefined): boolean {
  return !!s && /^https?:\/\//i.test(s.trim());
}
