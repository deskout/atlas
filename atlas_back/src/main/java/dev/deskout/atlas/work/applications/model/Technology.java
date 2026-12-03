package dev.deskout.atlas.work.applications.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Tecnología de una aplicación: Java 17, Angular 21, PostgreSQL 16… */
@Getter
@Setter
@NoArgsConstructor
public class Technology {

    @NotBlank(message = "La tecnología necesita un nombre.")
    @Size(max = 80, message = "El nombre de una tecnología no puede pasar de 80 caracteres.")
    private String name;

    @Size(max = 40, message = "La versión no puede pasar de 40 caracteres.")
    private String version;

    /** Back o front; si no llega, back */
    private TechLayer layer;
}
