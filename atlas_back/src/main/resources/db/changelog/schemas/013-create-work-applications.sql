--liquibase formatted sql

--changeset deskout:at_work_applications_table_create
-- Fichas de las aplicaciones que lleva el equipo. Las credenciales NO se guardan aquí:
-- "credentials_location" solo dice dónde están (KeePass, Vault…).
CREATE TABLE work.applications (
    application_id serial NOT NULL,
    code varchar(20) NOT NULL,
    name varchar(160) NOT NULL,
    description text NOT NULL DEFAULT '',
    kind varchar(20) NOT NULL DEFAULT 'WEB',
    status varchar(20) NOT NULL DEFAULT 'ACTIVE',
    criticality varchar(10) NOT NULL DEFAULT 'MEDIUM',
    business_area varchar(160) NOT NULL DEFAULT '',
    tech_owner_id integer,
    business_owner_id integer,
    repo_url text NOT NULL DEFAULT '',
    main_branch varchar(120) NOT NULL DEFAULT '',
    pipeline_url text NOT NULL DEFAULT '',
    credentials_location text NOT NULL DEFAULT '',
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT applications_pk PRIMARY KEY (application_id),
    CONSTRAINT applications_code_uk UNIQUE (code),
    CONSTRAINT applications_tech_owner_fk FOREIGN KEY (tech_owner_id) REFERENCES team.people (person_id) ON DELETE SET NULL,
    CONSTRAINT applications_business_owner_fk FOREIGN KEY (business_owner_id) REFERENCES team.people (person_id) ON DELETE SET NULL,
    CONSTRAINT applications_kind_check CHECK (kind IN ('WEB', 'API', 'BATCH', 'MOBILE', 'DESKTOP', 'LIBRARY')),
    CONSTRAINT applications_status_check CHECK (status IN ('DEVELOPMENT', 'ACTIVE', 'MAINTENANCE', 'DEPRECATED', 'RETIRED')),
    CONSTRAINT applications_criticality_check CHECK (criticality IN ('HIGH', 'MEDIUM', 'LOW'))
);
--rollback DROP TABLE work.applications;

--changeset deskout:at_work_application_projects_table_create
-- Una aplicación puede estar en varios proyectos y un proyecto tocar varias aplicaciones
CREATE TABLE work.application_projects (
    application_id integer NOT NULL,
    project_id integer NOT NULL,
    CONSTRAINT application_projects_pk PRIMARY KEY (application_id, project_id),
    CONSTRAINT application_projects_app_fk FOREIGN KEY (application_id) REFERENCES work.applications (application_id) ON DELETE CASCADE,
    CONSTRAINT application_projects_project_fk FOREIGN KEY (project_id) REFERENCES work.projects (project_id) ON DELETE CASCADE
);
CREATE INDEX application_projects_project_idx ON work.application_projects (project_id);
--rollback DROP TABLE work.application_projects;

--changeset deskout:at_work_application_technologies_table_create
CREATE TABLE work.application_technologies (
    technology_id serial NOT NULL,
    application_id integer NOT NULL,
    name varchar(80) NOT NULL,
    version varchar(40) NOT NULL DEFAULT '',
    position smallint NOT NULL DEFAULT 0,
    CONSTRAINT application_technologies_pk PRIMARY KEY (technology_id),
    CONSTRAINT application_technologies_app_fk FOREIGN KEY (application_id) REFERENCES work.applications (application_id) ON DELETE CASCADE
);
CREATE INDEX application_technologies_app_idx ON work.application_technologies (application_id);
--rollback DROP TABLE work.application_technologies;

--changeset deskout:at_work_application_environments_table_create
-- Un registro por entorno con datos (DEV, INT, PRE, PRO)
CREATE TABLE work.application_environments (
    application_id integer NOT NULL,
    env varchar(10) NOT NULL,
    front_url text NOT NULL DEFAULT '',
    api_url text NOT NULL DEFAULT '',
    docs_url text NOT NULL DEFAULT '',
    host varchar(255) NOT NULL DEFAULT '',
    ip varchar(64) NOT NULL DEFAULT '',
    port varchar(20) NOT NULL DEFAULT '',
    deploy_path text NOT NULL DEFAULT '',
    db_engine varchar(60) NOT NULL DEFAULT '',
    db_host varchar(255) NOT NULL DEFAULT '',
    db_name varchar(120) NOT NULL DEFAULT '',
    db_schema varchar(120) NOT NULL DEFAULT '',
    logs_path text NOT NULL DEFAULT '',
    version varchar(60) NOT NULL DEFAULT '',
    last_deploy date,
    notes text NOT NULL DEFAULT '',
    CONSTRAINT application_environments_pk PRIMARY KEY (application_id, env),
    CONSTRAINT application_environments_app_fk FOREIGN KEY (application_id) REFERENCES work.applications (application_id) ON DELETE CASCADE,
    CONSTRAINT application_environments_env_check CHECK (env IN ('DEV', 'INT', 'PRE', 'PRO'))
);
--rollback DROP TABLE work.application_environments;

--changeset deskout:at_work_application_links_table_create
-- Enlaces libres: Jira, Confluence, Sonar, Grafana, Kibana…
CREATE TABLE work.application_links (
    link_id serial NOT NULL,
    application_id integer NOT NULL,
    label varchar(120) NOT NULL,
    url text NOT NULL,
    position smallint NOT NULL DEFAULT 0,
    CONSTRAINT application_links_pk PRIMARY KEY (link_id),
    CONSTRAINT application_links_app_fk FOREIGN KEY (application_id) REFERENCES work.applications (application_id) ON DELETE CASCADE
);
CREATE INDEX application_links_app_idx ON work.application_links (application_id);
--rollback DROP TABLE work.application_links;

--changeset deskout:at_work_application_integrations_table_create
-- "source" llama a / depende de "target"
CREATE TABLE work.application_integrations (
    integration_id serial NOT NULL,
    source_id integer NOT NULL,
    target_id integer NOT NULL,
    kind varchar(20) NOT NULL DEFAULT 'REST',
    description text NOT NULL DEFAULT '',
    CONSTRAINT application_integrations_pk PRIMARY KEY (integration_id),
    CONSTRAINT application_integrations_source_fk FOREIGN KEY (source_id) REFERENCES work.applications (application_id) ON DELETE CASCADE,
    CONSTRAINT application_integrations_target_fk FOREIGN KEY (target_id) REFERENCES work.applications (application_id) ON DELETE CASCADE,
    CONSTRAINT application_integrations_self_check CHECK (source_id <> target_id),
    CONSTRAINT application_integrations_kind_check CHECK (kind IN ('REST', 'SOAP', 'QUEUE', 'DATABASE', 'FILE', 'OTHER'))
);
CREATE INDEX application_integrations_source_idx ON work.application_integrations (source_id);
CREATE INDEX application_integrations_target_idx ON work.application_integrations (target_id);
--rollback DROP TABLE work.application_integrations;
