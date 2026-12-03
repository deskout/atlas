--liquibase formatted sql

--changeset deskout:at_work_applications_physical_business_app
-- Identificadores de la aplicación en el inventario corporativo: aplicación física, aplicación
-- de negocio y el nombre de esta última. Texto libre.
ALTER TABLE work.applications ADD COLUMN physical_app varchar(160) NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN business_app varchar(160) NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN business_app_name varchar(160) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.applications DROP COLUMN physical_app, DROP COLUMN business_app, DROP COLUMN business_app_name;
