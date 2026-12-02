package dev.deskout.atlas.tools.diagrams.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

/** Diagrama de flujo. En los listados no viaja el contenido. */
@Getter
@Setter
@NoArgsConstructor
public class Diagram extends Core<Long> {

    @NotBlank(message = "El diagrama necesita un nombre.")
    @Size(max = 120, message = "El nombre no puede pasar de 120 caracteres.")
    private String name;

    /** JSON del editor; el back no lo interpreta */
    private String content;

    /** Solo lectura */
    private OffsetDateTime createdAt;

    /** Al guardar, el que se conocía: si ya no es el actual, conflicto */
    private OffsetDateTime updatedAt;
}
