--liquibase formatted sql

--changeset deskout:at_common_people_create
-- Grupos Comunes de Personas (Arquitectura, Clientes…): los ven todos los espacios.
-- Solo inventario: los datos de la ficha reducida, sin jornada, vacaciones ni 1:1.
CREATE SCHEMA IF NOT EXISTS common;
CREATE TABLE common.person_groups (
    group_id serial NOT NULL,
    name varchar(80) NOT NULL,
    created_at timestamptz DEFAULT now(),
    CONSTRAINT common_person_groups_pk PRIMARY KEY (group_id),
    CONSTRAINT common_person_groups_name_uk UNIQUE (name)
);
CREATE TABLE common.people (
    person_id serial NOT NULL,
    group_id integer NOT NULL,
    name varchar(120) NOT NULL,
    file_number varchar(7),
    email varchar(200),
    role varchar(120),
    seniority varchar(40),
    region varchar(80),
    city varchar(80),
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT common_people_pk PRIMARY KEY (person_id),
    CONSTRAINT common_people_group_fk FOREIGN KEY (group_id)
        REFERENCES common.person_groups (group_id) ON DELETE RESTRICT,
    CONSTRAINT common_people_file_number_uk UNIQUE (file_number),
    CONSTRAINT common_people_file_number_check CHECK (file_number ~ '^[A-Z][0-9]{6}$')
);
CREATE INDEX common_people_group_idx ON common.people (group_id);
--rollback DROP TABLE common.people; DROP TABLE common.person_groups; DROP SCHEMA common;
