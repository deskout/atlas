package dev.deskout.atlas.team.knowledge.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Nivel de una persona en una skill: 1 Básico … 5 Referente. 0 al guardar = quitarlo. */
@Getter
@Setter
@NoArgsConstructor
public class SkillLevel {

    @NotNull(message = "La persona es obligatoria.")
    private Long personId;

    @NotNull(message = "La skill es obligatoria.")
    private Long skillId;

    @NotNull(message = "El nivel es obligatorio.")
    @Min(value = 0, message = "El nivel va de 0 a 5.")
    @Max(value = 5, message = "El nivel va de 0 a 5.")
    private Integer level;
}
