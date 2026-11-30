--liquibase formatted sql

--changeset deskout:at_team_absences_table_create
CREATE TABLE team.absences (
    absence_id serial NOT NULL,
    person_id integer NOT NULL,
    kind varchar(20) NOT NULL,
    status varchar(20) NOT NULL DEFAULT 'APPROVED',
    start_date date NOT NULL,
    end_date date NOT NULL,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    CONSTRAINT absences_pk PRIMARY KEY (absence_id),
    CONSTRAINT absences_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE CASCADE,
    CONSTRAINT absences_kind_check CHECK (kind IN ('VACATION', 'SICK_LEAVE', 'PERSONAL', 'TRAINING', 'OTHER')),
    CONSTRAINT absences_status_check CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED')),
    CONSTRAINT absences_dates_check CHECK (end_date >= start_date)
);
CREATE INDEX absences_person_idx ON team.absences (person_id);
CREATE INDEX absences_dates_idx ON team.absences (start_date, end_date);
--rollback DROP TABLE team.absences;

--changeset deskout:at_team_holidays_table_create
CREATE TABLE team.holidays (
    holiday_id serial NOT NULL,
    day date NOT NULL,
    name varchar(120) NOT NULL,
    scope varchar(20) NOT NULL DEFAULT 'NATIONAL',
    -- Comunidad (REGIONAL) o municipio (LOCAL); vacío en los nacionales
    area varchar(80),
    CONSTRAINT holidays_pk PRIMARY KEY (holiday_id),
    CONSTRAINT holidays_scope_check CHECK (scope IN ('NATIONAL', 'REGIONAL', 'LOCAL')),
    CONSTRAINT holidays_area_check CHECK (scope = 'NATIONAL' OR area IS NOT NULL)
);
CREATE INDEX holidays_day_idx ON team.holidays (day);
--rollback DROP TABLE team.holidays;
