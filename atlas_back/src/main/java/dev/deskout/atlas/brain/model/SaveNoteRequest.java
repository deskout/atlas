package dev.deskout.atlas.brain.model;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class SaveNoteRequest {
    @NotNull(message = "Falta el contenido.")
    private String content;
    /** La versión que se cargó; si el fichero ha cambiado desde entonces, no se pisa */
    @NotNull(message = "Falta la versión.")
    private Long version;
}
