package dev.deskout.atlas.team.knowledge.mapper;

import dev.deskout.atlas.team.knowledge.model.LearningGoal;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface LearningGoalMapper {

    /** status: null = todos; "ACTIVE" = interesado o en curso; o un estado concreto */
    List<LearningGoal> findAll(@Param("status") String status);

    LearningGoal findById(@Param("id") Long id);

    void insert(LearningGoal goal);

    void update(LearningGoal goal);

    void delete(@Param("id") Long id);
}
