package dev.deskout.atlas.work.tasks.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

/** Nota fechada de una tarea */
@Getter
@Setter
@NoArgsConstructor
public class TaskNote extends Core<Long> {

    private Long taskId;

    @NotBlank(message = "La nota está vacía.")
    private String body;

    /** Solo lectura */
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
