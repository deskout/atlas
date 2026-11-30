package dev.deskout.atlas.brain.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Renombrar y/o mover una nota o carpeta */
@Getter
@Setter
@NoArgsConstructor
public class MoveRequest {
    @NotBlank(message = "Falta la ruta.")
    private String path;
    @NotNull(message = "Falta la carpeta de destino.")
    private String folder;
    @NotBlank(message = "El nombre es obligatorio.")
    private String name;
}
