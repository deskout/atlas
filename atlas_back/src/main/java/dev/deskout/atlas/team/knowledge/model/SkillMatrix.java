package dev.deskout.atlas.team.knowledge.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

/** Matriz de conocimiento: personas activas x skills, con niveles y objetivos de formación activos */
@Getter
@AllArgsConstructor
public class SkillMatrix {

    @Getter
    @AllArgsConstructor
    public static class PersonRef {
        private final Long id;
        private final String name;
    }

    @Getter
    @AllArgsConstructor
    public static class GoalRef {
        private final Long personId;
        private final Long skillId;
        private final Integer targetLevel;
    }

    private final List<Skill> skills;
    private final List<PersonRef> people;
    private final List<SkillLevel> levels;
    private final List<GoalRef> goals;
}
