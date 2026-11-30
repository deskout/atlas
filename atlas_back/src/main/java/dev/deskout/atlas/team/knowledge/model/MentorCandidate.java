package dev.deskout.atlas.team.knowledge.model;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Persona que domina una skill, con cuántas mentorías activas lleva ya */
@Getter
@Setter
@NoArgsConstructor
public class MentorCandidate {
    private Long personId;
    private String name;
    private Integer level;
    private Integer activeMentorships;
}
