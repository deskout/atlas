--liquibase formatted sql

--changeset deskout:at_work_applications_documentation
-- Documentación larga de cada aplicación (Markdown). Va aparte de la ficha: se carga y se guarda
-- sola, así la lista no la arrastra y editar la ficha no la pisa.
ALTER TABLE work.applications ADD COLUMN documentation text NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN documentation_updated_at timestamptz;
--rollback ALTER TABLE work.applications DROP COLUMN documentation_updated_at;
--rollback ALTER TABLE work.applications DROP COLUMN documentation;
