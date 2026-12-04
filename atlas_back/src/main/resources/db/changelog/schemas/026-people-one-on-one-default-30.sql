--liquibase formatted sql

--changeset deskout:at_team_people_one_on_one_default_30
-- Frecuencia de 1:1 por defecto para personas nuevas: 30 días (antes 14). Las existentes no cambian.
ALTER TABLE team.people ALTER COLUMN one_on_one_days SET DEFAULT 30;
--rollback ALTER TABLE team.people ALTER COLUMN one_on_one_days SET DEFAULT 14;
