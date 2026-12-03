--liquibase formatted sql

--changeset deskout:at_team_people_no_one_on_one
-- Frecuencia de 1:1 a 0: a esa persona no se le hace seguimiento de 1:1.
ALTER TABLE team.people DROP CONSTRAINT people_one_on_one_days_check;
ALTER TABLE team.people ADD CONSTRAINT people_one_on_one_days_check CHECK (one_on_one_days BETWEEN 0 AND 180);
--rollback UPDATE team.people SET one_on_one_days = 14 WHERE one_on_one_days = 0;
--rollback ALTER TABLE team.people DROP CONSTRAINT people_one_on_one_days_check;
--rollback ALTER TABLE team.people ADD CONSTRAINT people_one_on_one_days_check CHECK (one_on_one_days BETWEEN 1 AND 180);
