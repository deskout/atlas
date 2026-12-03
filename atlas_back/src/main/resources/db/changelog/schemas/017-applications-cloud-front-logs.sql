--liquibase formatted sql

--changeset deskout:at_work_applications_cloud_front_logs
-- "cloud": la aplicación está en cloud y no hay servidor propio, así que los entornos no llevan
-- host, IP ni puerto (solo la ruta de despliegue).
-- "front_logs_path": con back y front separados (single_repo = false), logs_path son los logs
-- del back y estos los del front. Con un solo proyecto se queda vacío.
ALTER TABLE work.applications ADD COLUMN cloud boolean NOT NULL DEFAULT false;
ALTER TABLE work.application_environments ADD COLUMN front_logs_path text NOT NULL DEFAULT '';
--rollback ALTER TABLE work.application_environments DROP COLUMN front_logs_path;
--rollback ALTER TABLE work.applications DROP COLUMN cloud;
