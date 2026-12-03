--liquibase formatted sql

--changeset deskout:at_work_applications_drop_front_logs
-- Vuelve a haber un solo campo de logs por entorno (logs_path), sea un proyecto o dos
ALTER TABLE work.application_environments DROP COLUMN front_logs_path;
--rollback ALTER TABLE work.application_environments ADD COLUMN front_logs_path text NOT NULL DEFAULT '';
