--liquibase formatted sql

--changeset deskout:at_work_applications_drop_server
-- Fuera host, IP y puerto de los entornos. Los entornos que solo tenían eso se quedan vacíos y
-- se borran, igual que hace la aplicación al guardar.
ALTER TABLE work.application_environments DROP COLUMN host;
ALTER TABLE work.application_environments DROP COLUMN ip;
ALTER TABLE work.application_environments DROP COLUMN port;
DELETE FROM work.application_environments
WHERE last_deploy IS NULL
  AND front_url = '' AND api_url = '' AND docs_url = '' AND deploy_path = ''
  AND db_engine = '' AND db_host = '' AND db_name = '' AND db_schema = ''
  AND logs_path = '' AND version = '' AND notes = '';
--rollback ALTER TABLE work.application_environments ADD COLUMN port varchar(20) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.application_environments ADD COLUMN ip varchar(64) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.application_environments ADD COLUMN host varchar(255) NOT NULL DEFAULT '';
