package dev.deskout.atlas.brain.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Nota o carpeta nueva dentro de "folder" ("" es la raíz) */
@Getter
@Setter
@NoArgsConstructor
public class CreateRequest {
    @NotNull(message = "Falta la carpeta.")
    private String folder;
    @NotBlank(message = "El nombre es obligatorio.")
    private String name;
}
