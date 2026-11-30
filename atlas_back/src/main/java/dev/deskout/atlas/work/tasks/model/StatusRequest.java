package dev.deskout.atlas.work.tasks.model;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class StatusRequest {
    @NotNull(message = "El estado es obligatorio.")
    private TaskStatus status;
}
