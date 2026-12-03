--liquibase formatted sql

--changeset deskout:at_work_application_technologies_layer
-- Cada tecnología es del back o del front. Las que ya había pasan al back salvo las que son
-- claramente de front por su nombre; lo que quede mal se corrige a mano desde la ficha.
ALTER TABLE work.application_technologies ADD COLUMN layer varchar(10) NOT NULL DEFAULT 'BACK';
ALTER TABLE work.application_technologies ADD CONSTRAINT application_technologies_layer_check CHECK (layer IN ('BACK', 'FRONT'));
UPDATE work.application_technologies SET layer = 'FRONT'
WHERE name ~* '(angular|react|vue|svelte|next\.?js|nuxt|typescript|javascript|html|css|sass|scss|less|tailwind|bootstrap|primeng|material|rxjs|ngrx|redux|vite|webpack|jquery|ionic)';
--rollback ALTER TABLE work.application_technologies DROP COLUMN layer;
