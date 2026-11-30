package dev.deskout.atlas.team.knowledge.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

/** Propuesta para reducir el riesgo de una skill que domina una persona o ninguna */
@Getter
@AllArgsConstructor
public class TrainingSuggestion {
    private final Long skillId;
    private final String skillName;
    private final List<String> experts;
    private final Long learnerId;
    private final String learnerName;
    private final Integer learnerLevel;
    private final Long mentorId;
    private final String mentorName;
}
