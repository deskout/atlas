--liquibase formatted sql

--changeset deskout:at_work_applications_physical_app_names
-- Nombre de la aplicación física, además de su código (physical_app / front_physical_app).
-- Con back y front separados, uno para cada; con un solo proyecto, el del front se queda vacío.
ALTER TABLE work.applications ADD COLUMN physical_app_name varchar(160) NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN front_physical_app_name varchar(160) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.applications DROP COLUMN physical_app_name, DROP COLUMN front_physical_app_name;
