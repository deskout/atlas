--liquibase formatted sql

--changeset deskout:at_team_skills_position
-- Orden manual de las skills en la matriz (se reordenan arrastrando). Arranca con el orden que había.
ALTER TABLE team.skills ADD COLUMN position integer NOT NULL DEFAULT 0;
UPDATE team.skills s SET position = o.rn
FROM (SELECT skill_id, row_number() OVER (ORDER BY category NULLS LAST, lower(name)) AS rn FROM team.skills) o
WHERE s.skill_id = o.skill_id;
--rollback ALTER TABLE team.skills DROP COLUMN position;
