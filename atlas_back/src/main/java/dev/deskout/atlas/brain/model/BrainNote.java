package dev.deskout.atlas.brain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.OffsetDateTime;

/**
 * Una nota con su contenido. "version" es la fecha de modificación del fichero en milisegundos:
 * al guardar se comprueba que no haya cambiado por fuera (p. ej. desde Obsidian).
 */
@Getter
@AllArgsConstructor
public class BrainNote {
    private final String name;
    private final String path;
    private final String content;
    private final long version;
    private final OffsetDateTime updatedAt;
}
