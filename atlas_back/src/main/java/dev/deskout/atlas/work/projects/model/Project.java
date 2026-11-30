package dev.deskout.atlas.work.projects.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Proyecto: agrupa tareas. El código (API, WEB…) prefija las tareas: API-12. */
@Getter
@Setter
@NoArgsConstructor
public class Project extends Core<Long> {

    @NotBlank(message = "El código es obligatorio.")
    @Size(max = 20, message = "El código no puede pasar de 20 caracteres.")
    @Pattern(regexp = "^\\s*[A-Za-z0-9_-]+\\s*$", message = "El código solo admite letras, números, - y _.")
    private String code;

    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 160, message = "El nombre no puede pasar de 160 caracteres.")
    private String name;

    private String description;

    @NotNull(message = "El estado es obligatorio.")
    private ProjectStatus status;

    private LocalDate startDate;
    private LocalDate endDate;

    /** Solo lectura */
    private Integer openTasks;
    private Integer doneTasks;
    private Double estimateHours;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
