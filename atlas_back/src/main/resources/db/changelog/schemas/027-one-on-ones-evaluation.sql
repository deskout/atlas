--liquibase formatted sql

--changeset deskout:at_team_one_on_ones_evaluation
-- Evaluación: entrada sin reunión con la persona; no cuenta como 1:1 para la frecuencia.
ALTER TABLE team.one_on_ones ADD COLUMN evaluation boolean NOT NULL DEFAULT false;
--rollback ALTER TABLE team.one_on_ones DROP COLUMN evaluation;
