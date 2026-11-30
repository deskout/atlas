package dev.deskout.atlas.team.absences.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class Absence extends Core<Long> {

    @NotNull(message = "La persona es obligatoria.")
    private Long personId;

    @NotNull(message = "El tipo es obligatorio.")
    private AbsenceKind kind;

    @NotNull(message = "El estado es obligatorio.")
    private AbsenceStatus status;

    @NotNull(message = "La fecha de inicio es obligatoria.")
    private LocalDate startDate;

    @NotNull(message = "La fecha de fin es obligatoria.")
    private LocalDate endDate;

    private String notes;

    /** Solo lectura */
    private String personName;
    /** Días laborables que ocupa, sin fines de semana ni festivos de la persona */
    private Integer workingDays;
    private OffsetDateTime createdAt;
}
