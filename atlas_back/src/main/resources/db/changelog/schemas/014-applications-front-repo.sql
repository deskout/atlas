--liquibase formatted sql

--changeset deskout:at_work_applications_front_repo
-- Lo normal es que una aplicación tenga el back y el front en proyectos separados: repo_url,
-- main_branch y pipeline_url son entonces los del back y estos los del front. Con
-- single_repo = true hay un solo proyecto y estos se quedan vacíos.
ALTER TABLE work.applications ADD COLUMN single_repo boolean NOT NULL DEFAULT false;
ALTER TABLE work.applications ADD COLUMN front_repo_url text NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN front_main_branch varchar(120) NOT NULL DEFAULT '';
ALTER TABLE work.applications ADD COLUMN front_pipeline_url text NOT NULL DEFAULT '';
--rollback ALTER TABLE work.applications DROP COLUMN single_repo, DROP COLUMN front_repo_url, DROP COLUMN front_main_branch, DROP COLUMN front_pipeline_url;
