package dev.deskout.atlas.team.knowledge.mapper;

import dev.deskout.atlas.team.knowledge.model.MentorCandidate;
import dev.deskout.atlas.team.knowledge.model.Skill;
import dev.deskout.atlas.team.knowledge.model.SkillLevel;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SkillMapper {

    List<Skill> findAll();

    Skill findById(@Param("id") Long id);

    void insert(Skill skill);

    void update(Skill skill);

    void updatePosition(@Param("id") Long id, @Param("position") int position);

    void delete(@Param("id") Long id);

    /** Niveles de las personas activas */
    List<SkillLevel> findLevels();

    Integer findLevel(@Param("personId") Long personId, @Param("skillId") Long skillId);

    void upsertLevel(SkillLevel level);

    void deleteLevel(@Param("personId") Long personId, @Param("skillId") Long skillId);

    /** Personas activas con nivel >= minLevel en la skill */
    List<MentorCandidate> findMentors(@Param("skillId") Long skillId, @Param("minLevel") int minLevel);
}
