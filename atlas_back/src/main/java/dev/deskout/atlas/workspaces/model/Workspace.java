package dev.deskout.atlas.workspaces.model;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

/**
 * Un espacio de trabajo: todos los datos de Atlas de un cliente (banca, seguros…). Cada uno
 * tiene su BD y su carpeta en el cerebro; los festivos y las notas de Común son de todos.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Workspace {
    private Long id;
    private String name;
    private String dbName;
    private String brainFolder;
    private boolean current;
    /** Usa la BD principal (la de los festivos): no se puede borrar */
    private boolean main;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastOpenedAt;
}
