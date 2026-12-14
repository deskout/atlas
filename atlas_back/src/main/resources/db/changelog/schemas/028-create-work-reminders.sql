--liquibase formatted sql

--changeset deskout:at_work_reminders_table_create
-- Recordatorios: avisan con una notificación de escritorio a su hora. Las horas son locales (sin zona):
-- las pone y las compara quien usa Atlas, no el servidor.
CREATE TABLE work.reminders (
    reminder_id serial NOT NULL,
    text text NOT NULL,
    remind_at timestamp NOT NULL,
    -- NONE, DAILY, WEEKDAYS, WEEKLY o MONTHLY
    repeat_mode varchar(10) NOT NULL DEFAULT 'NONE',
    -- Enlace opcional a lo que se recuerda
    task_id integer,
    person_id integer,
    one_on_one_id integer,
    done boolean NOT NULL DEFAULT false,
    -- Cuándo se avisó de la vez actual; NULL = aún no
    notified_at timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT reminders_pk PRIMARY KEY (reminder_id),
    CONSTRAINT reminders_task_fk FOREIGN KEY (task_id) REFERENCES work.tasks (task_id) ON DELETE SET NULL,
    CONSTRAINT reminders_person_fk FOREIGN KEY (person_id) REFERENCES team.people (person_id) ON DELETE SET NULL,
    CONSTRAINT reminders_one_on_one_fk FOREIGN KEY (one_on_one_id) REFERENCES team.one_on_ones (one_on_one_id) ON DELETE SET NULL,
    CONSTRAINT reminders_repeat_check CHECK (repeat_mode IN ('NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY'))
);
CREATE INDEX reminders_due_idx ON work.reminders (remind_at) WHERE NOT done;
--rollback DROP TABLE work.reminders;
