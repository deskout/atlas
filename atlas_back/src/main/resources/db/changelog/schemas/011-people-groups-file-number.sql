--liquibase formatted sql

--changeset deskout:at_team_person_groups_create
-- Grupos de personas que no son del equipo (Arquitectura, Clientes…): solo inventario, sin lógica.
-- Las personas del equipo no tienen grupo (group_id NULL).
CREATE TABLE team.person_groups (
    group_id serial NOT NULL,
    name varchar(80) NOT NULL,
    created_at timestamptz DEFAULT now(),
    CONSTRAINT person_groups_pk PRIMARY KEY (group_id),
    CONSTRAINT person_groups_name_uk UNIQUE (name)
);
ALTER TABLE team.people ADD COLUMN group_id integer
    CONSTRAINT people_group_fk REFERENCES team.person_groups (group_id) ON DELETE RESTRICT;
CREATE INDEX people_group_idx ON team.people (group_id);
--rollback ALTER TABLE team.people DROP COLUMN group_id; DROP TABLE team.person_groups;

--changeset deskout:at_team_people_file_number
-- Expediente: una letra mayúscula y 6 dígitos (A123456). Opcional, pero no se repite.
ALTER TABLE team.people ADD COLUMN file_number varchar(7)
    CONSTRAINT people_file_number_uk UNIQUE
    CONSTRAINT people_file_number_check CHECK (file_number ~ '^[A-Z][0-9]{6}$');
--rollback ALTER TABLE team.people DROP COLUMN file_number;
