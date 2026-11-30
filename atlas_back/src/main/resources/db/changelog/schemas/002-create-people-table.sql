--liquibase formatted sql

--changeset deskout:at_team_people_table_create
CREATE TABLE team.people (
    person_id serial NOT NULL,
    name varchar(120) NOT NULL,
    email varchar(200),
    role varchar(120),
    seniority varchar(40),
    start_date date,
    weekly_hours numeric(5, 2) NOT NULL DEFAULT 40,
    vacation_days integer NOT NULL DEFAULT 22,
    -- Comunidad autónoma y municipio: deciden qué festivos le tocan
    region varchar(80),
    city varchar(80),
    one_on_one_days integer NOT NULL DEFAULT 14,
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT people_pk PRIMARY KEY (person_id),
    CONSTRAINT people_weekly_hours_check CHECK (weekly_hours BETWEEN 0 AND 60),
    CONSTRAINT people_one_on_one_days_check CHECK (one_on_one_days BETWEEN 1 AND 180)
);
--rollback DROP TABLE team.people;
