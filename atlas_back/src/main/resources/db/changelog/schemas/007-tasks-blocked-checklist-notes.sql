--liquibase formatted sql

--changeset deskout:at_work_tasks_status_blocked
-- «Por hacer» (TODO) desaparece y entra «Bloqueado» (BLOCKED). Lo que estaba por hacer pasa al backlog.
ALTER TABLE work.tasks DROP CONSTRAINT tasks_status_check;
UPDATE work.tasks SET status = 'BACKLOG', updated_at = now() WHERE status = 'TODO';
ALTER TABLE work.tasks ALTER COLUMN status SET DEFAULT 'BACKLOG';
ALTER TABLE work.tasks ADD CONSTRAINT tasks_status_check CHECK (status IN ('BACKLOG', 'BLOCKED', 'DOING', 'REVIEW', 'DONE'));
--rollback ALTER TABLE work.tasks DROP CONSTRAINT tasks_status_check;
--rollback UPDATE work.tasks SET status = 'TODO' WHERE status = 'BLOCKED';
--rollback ALTER TABLE work.tasks ALTER COLUMN status SET DEFAULT 'TODO';
--rollback ALTER TABLE work.tasks ADD CONSTRAINT tasks_status_check CHECK (status IN ('BACKLOG', 'TODO', 'DOING', 'REVIEW', 'DONE'));

--changeset deskout:at_work_task_checklist_items_table_create
CREATE TABLE work.task_checklist_items (
    item_id serial NOT NULL,
    task_id integer NOT NULL,
    text varchar(300) NOT NULL,
    done boolean NOT NULL DEFAULT false,
    position integer NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    CONSTRAINT task_checklist_items_pk PRIMARY KEY (item_id),
    CONSTRAINT task_checklist_items_task_fk FOREIGN KEY (task_id) REFERENCES work.tasks (task_id) ON DELETE CASCADE
);
CREATE INDEX task_checklist_items_task_idx ON work.task_checklist_items (task_id);
--rollback DROP TABLE work.task_checklist_items;

--changeset deskout:at_work_task_notes_table_create
CREATE TABLE work.task_notes (
    note_id serial NOT NULL,
    task_id integer NOT NULL,
    body text NOT NULL,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT task_notes_pk PRIMARY KEY (note_id),
    CONSTRAINT task_notes_task_fk FOREIGN KEY (task_id) REFERENCES work.tasks (task_id) ON DELETE CASCADE
);
CREATE INDEX task_notes_task_idx ON work.task_notes (task_id);
--rollback DROP TABLE work.task_notes;
