--liquibase formatted sql

--changeset deskout:at_team_one_on_ones_table_create
CREATE TABLE team.one_on_ones (
    one_on_one_id serial NOT NULL,
    person_id integer NOT NULL,
    day date NOT NULL,
    mood smallint,
    topics text NOT NULL DEFAULT '',
    agreements text NOT NULL DEFAULT '',
    -- Solo para el manager
    private_notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT one_on_ones_pk PRIMARY KEY (one_on_one_id),
    CONSTRAINT one_on_ones_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE CASCADE,
    CONSTRAINT one_on_ones_mood_check CHECK (mood BETWEEN 1 AND 5)
);
CREATE INDEX one_on_ones_person_idx ON team.one_on_ones (person_id, day DESC);
--rollback DROP TABLE team.one_on_ones;
