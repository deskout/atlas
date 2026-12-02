--liquibase formatted sql

--changeset deskout:at_tools_schema_create
-- Herramientas del Cerebro (diagramas…): lo que guardan va en su propio esquema.
CREATE SCHEMA IF NOT EXISTS tools;
--rollback DROP SCHEMA tools;

--changeset deskout:at_tools_diagrams_table_create
-- Diagramas de flujo. "content" es el JSON del editor (figuras y conectores: {"elements": [...]}), tal cual lo manda el front.
CREATE TABLE tools.diagrams (
    diagram_id serial NOT NULL,
    name varchar(120) NOT NULL,
    content text NOT NULL DEFAULT '{"elements":[]}',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT diagrams_pk PRIMARY KEY (diagram_id)
);
--rollback DROP TABLE tools.diagrams;
