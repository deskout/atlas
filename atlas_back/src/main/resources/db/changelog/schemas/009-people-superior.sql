--liquibase formatted sql

--changeset deskout:at_team_people_superior
-- Superiores (jefes, responsables): están en Personas y en Ausencias, pero no cuentan como equipo en el Panel.
ALTER TABLE team.people ADD COLUMN superior boolean NOT NULL DEFAULT false;
--rollback ALTER TABLE team.people DROP COLUMN superior;
