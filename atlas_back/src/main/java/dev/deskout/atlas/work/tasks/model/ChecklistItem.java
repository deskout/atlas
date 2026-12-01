package dev.deskout.atlas.work.tasks.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Un punto de la checklist de una tarea */
@Getter
@Setter
@NoArgsConstructor
public class ChecklistItem extends Core<Long> {

    private Long taskId;

    @NotBlank(message = "El texto es obligatorio.")
    @Size(max = 300, message = "El texto no puede pasar de 300 caracteres.")
    private String text;

    private boolean done;

    /** Solo lectura: orden en la lista */
    private Integer position;
}
