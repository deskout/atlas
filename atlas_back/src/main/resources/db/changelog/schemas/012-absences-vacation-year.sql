--liquibase formatted sql

--changeset deskout:at_team_absences_vacation_year
-- Año al que se imputan unas vacaciones: normalmente el de su inicio, pero pueden ser días
-- sobrantes del año anterior (vacaciones de 2026 disfrutadas en enero de 2027).
-- Solo tiene valor en las vacaciones.
ALTER TABLE team.absences ADD COLUMN vacation_year smallint;
UPDATE team.absences SET vacation_year = EXTRACT(YEAR FROM start_date) WHERE kind = 'VACATION';
ALTER TABLE team.absences ADD CONSTRAINT absences_vacation_year_check
    CHECK ((kind = 'VACATION') = (vacation_year IS NOT NULL));
CREATE INDEX absences_vacation_year_idx ON team.absences (vacation_year) WHERE vacation_year IS NOT NULL;
--rollback ALTER TABLE team.absences DROP COLUMN vacation_year;
