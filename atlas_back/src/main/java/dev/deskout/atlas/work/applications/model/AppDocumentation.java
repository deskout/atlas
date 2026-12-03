package dev.deskout.atlas.work.applications.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

/** Documentación de una aplicación: un único Markdown, que puede ser largo. */
@Getter
@Setter
@NoArgsConstructor
public class AppDocumentation {

    @NotNull(message = "Falta el contenido.")
    @Size(max = 2_000_000, message = "La documentación es demasiado larga.")
    private String content;

    /** null si nunca se ha escrito */
    private OffsetDateTime updatedAt;
}
