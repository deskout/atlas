--liquibase formatted sql

--changeset deskout:at_team_one_on_ones_assessment
-- Valoración del 1:1: un par de frases sobre calidad, eficiencia, plazos, mejoras y fortalezas.
ALTER TABLE team.one_on_ones ADD COLUMN quality text NOT NULL DEFAULT '';
ALTER TABLE team.one_on_ones ADD COLUMN efficiency text NOT NULL DEFAULT '';
ALTER TABLE team.one_on_ones ADD COLUMN deadlines text NOT NULL DEFAULT '';
ALTER TABLE team.one_on_ones ADD COLUMN improvements text NOT NULL DEFAULT '';
ALTER TABLE team.one_on_ones ADD COLUMN strengths text NOT NULL DEFAULT '';
--rollback ALTER TABLE team.one_on_ones DROP COLUMN quality, DROP COLUMN efficiency, DROP COLUMN deadlines, DROP COLUMN improvements, DROP COLUMN strengths;
