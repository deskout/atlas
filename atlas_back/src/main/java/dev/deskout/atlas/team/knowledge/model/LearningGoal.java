package dev.deskout.atlas.team.knowledge.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Objetivo de formación: una persona quiere (o debe) llegar a un nivel en una skill, con un mentor. */
@Getter
@Setter
@NoArgsConstructor
public class LearningGoal extends Core<Long> {

    @NotNull(message = "La persona es obligatoria.")
    private Long personId;

    @NotNull(message = "La skill es obligatoria.")
    private Long skillId;

    private Long mentorId;

    @NotNull(message = "El nivel objetivo es obligatorio.")
    @Min(value = 1, message = "El nivel objetivo va de 1 a 5.")
    @Max(value = 5, message = "El nivel objetivo va de 1 a 5.")
    private Integer targetLevel;

    @NotNull(message = "El estado es obligatorio.")
    private GoalStatus status;

    private LocalDate dueDate;
    private String notes;

    /** Solo lectura */
    private String personName;
    private String skillName;
    private String mentorName;
    private Integer currentLevel;
    /** Al completarlo se subió el nivel en la matriz */
    private boolean levelUpdated;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
