--liquibase formatted sql

--changeset deskout:at_schemas_create
CREATE SCHEMA IF NOT EXISTS team;
CREATE SCHEMA IF NOT EXISTS work;
--rollback DROP SCHEMA work; DROP SCHEMA team;
