package dev.deskout.atlas.work.tasks.model;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/** Asignar una tarea a alguien (desde el Panel). Si viene estado, se cambia también. */
@Getter
@Setter
public class AssignRequest {
    @NotNull(message = "Falta la persona.")
    private Long assigneeId;

    private TaskStatus status;
}
