package dev.deskout.atlas.brain.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.OffsetDateTime;
import java.util.List;

/** Carpeta o nota del cerebro. La ruta es relativa a la raíz del vault y usa "/". */
@Getter
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class BrainNode {

    public enum Type { FOLDER, NOTE }

    private final Type type;
    /** Nombre visible: el de la carpeta, o el del fichero sin ".md" */
    private final String name;
    private final String path;
    /** Solo notas */
    private final OffsetDateTime updatedAt;
    /** Solo carpetas: primero subcarpetas y luego notas, por nombre */
    private final List<BrainNode> children;
}
