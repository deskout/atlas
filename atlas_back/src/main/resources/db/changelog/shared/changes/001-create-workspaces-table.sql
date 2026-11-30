--liquibase formatted sql

--changeset deskout:at_core_workspaces_table_create
CREATE SCHEMA IF NOT EXISTS core;
CREATE TABLE core.workspaces (
    workspace_id serial NOT NULL,
    name varchar(60) NOT NULL,
    -- BD de Postgres con los datos del espacio (la principal para el primero)
    db_name varchar(63) NOT NULL,
    -- Carpeta del espacio dentro del cerebro (cerebro/<carpeta>)
    brain_folder varchar(120) NOT NULL,
    is_current boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_opened_at timestamptz,
    CONSTRAINT workspaces_pk PRIMARY KEY (workspace_id),
    CONSTRAINT workspaces_db_uk UNIQUE (db_name),
    CONSTRAINT workspaces_brain_uk UNIQUE (brain_folder)
);
CREATE UNIQUE INDEX workspaces_name_uk ON core.workspaces (lower(name));
CREATE UNIQUE INDEX workspaces_current_uk ON core.workspaces (is_current) WHERE is_current;
--rollback DROP TABLE core.workspaces;
