package dev.deskout.atlas.team.oneonones.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class OneOnOne extends Core<Long> {

    @NotNull(message = "La persona es obligatoria.")
    private Long personId;

    @NotNull(message = "La fecha es obligatoria.")
    private LocalDate day;

    /** Evaluación sin reunión: no cuenta como 1:1 y el ánimo pasa a ser la valoración */
    private boolean evaluation;

    /** 1 (mal) a 5 (muy bien); opcional. En una evaluación, la valoración */
    @Min(value = 1, message = "El ánimo va de 1 a 5.")
    @Max(value = 5, message = "El ánimo va de 1 a 5.")
    private Integer mood;

    private String topics;
    private String agreements;
    /** Valoración: un par de frases por apartado */
    private String quality;
    private String efficiency;
    private String deadlines;
    private String improvements;
    private String strengths;
    /** Solo para el manager */
    private String privateNotes;

    /** Solo lectura */
    private String personName;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
