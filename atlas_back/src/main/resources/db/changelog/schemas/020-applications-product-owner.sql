--liquibase formatted sql

--changeset deskout:at_work_applications_product_owner
-- Product Owner: se elige entre las personas del grupo "Clientes", pero se guarda el nombre y no
-- el id, porque ese grupo puede ser Común (otra BD) y las personas cambian de id al moverse entre
-- el espacio y lo común.
ALTER TABLE work.applications ADD COLUMN product_owner varchar(160) NOT NULL DEFAULT '';
--rollback ALTER TABLE work.applications DROP COLUMN product_owner;
