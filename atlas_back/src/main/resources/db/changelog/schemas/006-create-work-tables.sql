--liquibase formatted sql

--changeset deskout:at_work_projects_table_create
CREATE TABLE work.projects (
    project_id serial NOT NULL,
    code varchar(20) NOT NULL,
    name varchar(160) NOT NULL,
    description text NOT NULL DEFAULT '',
    status varchar(20) NOT NULL DEFAULT 'ACTIVE',
    start_date date,
    end_date date,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT projects_pk PRIMARY KEY (project_id),
    CONSTRAINT projects_code_uk UNIQUE (code),
    CONSTRAINT projects_status_check CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED'))
);
--rollback DROP TABLE work.projects;

--changeset deskout:at_work_tasks_table_create
CREATE TABLE work.tasks (
    task_id serial NOT NULL,
    project_id integer NOT NULL,
    assignee_id integer,
    title varchar(200) NOT NULL,
    description text NOT NULL DEFAULT '',
    status varchar(20) NOT NULL DEFAULT 'TODO',
    priority smallint NOT NULL DEFAULT 2,
    estimate_hours numeric(7, 2),
    -- Inicio previsto: la planificación reparte las horas desde aquí hasta la fecha límite
    start_date date,
    due_date date,
    completed_at timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT tasks_pk PRIMARY KEY (task_id),
    CONSTRAINT tasks_project_fk FOREIGN KEY (project_id) REFERENCES work.projects (project_id) ON DELETE CASCADE,
    CONSTRAINT tasks_assignee_fk FOREIGN KEY (assignee_id) REFERENCES team.people (person_id) ON DELETE SET NULL,
    CONSTRAINT tasks_status_check CHECK (status IN ('BACKLOG', 'TODO', 'DOING', 'REVIEW', 'DONE')),
    CONSTRAINT tasks_priority_check CHECK (priority BETWEEN 1 AND 4),
    CONSTRAINT tasks_dates_check CHECK (start_date IS NULL OR due_date IS NULL OR due_date >= start_date)
);
CREATE INDEX tasks_project_idx ON work.tasks (project_id);
CREATE INDEX tasks_assignee_idx ON work.tasks (assignee_id);
--rollback DROP TABLE work.tasks;

--changeset deskout:at_work_time_entries_table_create
CREATE TABLE work.time_entries (
    entry_id serial NOT NULL,
    person_id integer NOT NULL,
    task_id integer,
    day date NOT NULL,
    hours numeric(5, 2) NOT NULL,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now(),
    CONSTRAINT time_entries_pk PRIMARY KEY (entry_id),
    CONSTRAINT time_entries_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE CASCADE,
    CONSTRAINT time_entries_task_fk FOREIGN KEY (task_id) REFERENCES work.tasks (task_id) ON DELETE SET NULL,
    CONSTRAINT time_entries_hours_check CHECK (hours > 0 AND hours <= 24)
);
CREATE INDEX time_entries_day_idx ON work.time_entries (day);
CREATE INDEX time_entries_person_idx ON work.time_entries (person_id);
CREATE INDEX time_entries_task_idx ON work.time_entries (task_id);
--rollback DROP TABLE work.time_entries;
