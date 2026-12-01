package dev.deskout.atlas.work.tasks.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class Task extends Core<Long> {

    @NotNull(message = "El proyecto es obligatorio.")
    private Long projectId;

    private Long assigneeId;

    @NotBlank(message = "El título es obligatorio.")
    @Size(max = 200, message = "El título no puede pasar de 200 caracteres.")
    private String title;

    private String description;

    @NotNull(message = "El estado es obligatorio.")
    private TaskStatus status;

    /** 1 Baja, 2 Media, 3 Alta, 4 Crítica */
    @NotNull(message = "La prioridad es obligatoria.")
    @Min(value = 1, message = "La prioridad va de 1 a 4.")
    @Max(value = 4, message = "La prioridad va de 1 a 4.")
    private Integer priority;

    @DecimalMin(value = "0", message = "La estimación no puede ser negativa.")
    @DecimalMax(value = "9999", message = "La estimación es demasiado grande.")
    private Double estimateHours;

    /** Inicio previsto (planificación) */
    private LocalDate startDate;
    private LocalDate dueDate;

    /** Solo lectura */
    private String projectCode;
    private String projectName;
    private String assigneeName;
    private OffsetDateTime completedAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    /** Para la tarjeta del tablero */
    private int checklistTotal;
    private int checklistDone;
    private int notesCount;
}
