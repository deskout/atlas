--liquibase formatted sql

--changeset deskout:at_team_skills_table_create
CREATE TABLE team.skills (
    skill_id serial NOT NULL,
    name varchar(80) NOT NULL,
    category varchar(80),
    CONSTRAINT skills_pk PRIMARY KEY (skill_id),
    CONSTRAINT skills_name_uk UNIQUE (name)
);
--rollback DROP TABLE team.skills;

--changeset deskout:at_team_person_skills_table_create
CREATE TABLE team.person_skills (
    person_id integer NOT NULL,
    skill_id integer NOT NULL,
    level smallint NOT NULL,
    CONSTRAINT person_skills_pk PRIMARY KEY (person_id, skill_id),
    CONSTRAINT person_skills_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE CASCADE,
    CONSTRAINT person_skills_skill_fk FOREIGN KEY (skill_id) REFERENCES team.skills (skill_id) ON DELETE CASCADE,
    CONSTRAINT person_skills_level_check CHECK (level BETWEEN 1 AND 5)
);
--rollback DROP TABLE team.person_skills;

--changeset deskout:at_team_learning_goals_table_create
CREATE TABLE team.learning_goals (
    goal_id serial NOT NULL,
    person_id integer NOT NULL,
    skill_id integer NOT NULL,
    mentor_id integer,
    target_level smallint NOT NULL DEFAULT 3,
    status varchar(20) NOT NULL DEFAULT 'INTERESTED',
    due_date date,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT learning_goals_pk PRIMARY KEY (goal_id),
    CONSTRAINT learning_goals_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE CASCADE,
    CONSTRAINT learning_goals_skill_fk FOREIGN KEY (skill_id) REFERENCES team.skills (skill_id) ON DELETE CASCADE,
    CONSTRAINT learning_goals_mentor_fk FOREIGN KEY (mentor_id) REFERENCES team.people (person_id) ON DELETE SET NULL,
    CONSTRAINT learning_goals_level_check CHECK (target_level BETWEEN 1 AND 5),
    CONSTRAINT learning_goals_status_check CHECK (status IN ('INTERESTED', 'IN_PROGRESS', 'DONE', 'DISCARDED')),
    CONSTRAINT learning_goals_mentor_check CHECK (mentor_id IS NULL OR mentor_id <> person_id)
);
--rollback DROP TABLE team.learning_goals;
