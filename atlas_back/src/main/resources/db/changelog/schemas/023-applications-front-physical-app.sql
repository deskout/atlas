--liquibase formatted sql

--changeset deskout:at_work_applications_front_physical_app
-- Con back y front en proyectos separados, cada uno tiene su aplicación física: physical_app es
-- entonces la del back y esta la del front. Con un solo proyecto se queda vacía.
ALTER TABLE work.applications ADD COLUMN front_physical_app varchar(160) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.applications DROP COLUMN front_physical_app;
