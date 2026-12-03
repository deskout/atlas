package dev.deskout.atlas.work.applications.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/** Dónde y cómo está desplegada una aplicación en un entorno */
@Getter
@Setter
@NoArgsConstructor
public class AppEnvironment {

    @NotNull(message = "Falta el entorno.")
    private Environment env;

    private String frontUrl;
    private String apiUrl;
    /** Swagger / OpenAPI */
    private String docsUrl;

    private String deployPath;

    @Size(max = 60, message = "El motor de BD no puede pasar de 60 caracteres.")
    private String dbEngine;
    @Size(max = 255, message = "El servidor de BD no puede pasar de 255 caracteres.")
    private String dbHost;
    @Size(max = 120, message = "El nombre de la BD no puede pasar de 120 caracteres.")
    private String dbName;
    @Size(max = 120, message = "El esquema no puede pasar de 120 caracteres.")
    private String dbSchema;

    private String logsPath;

    @Size(max = 60, message = "La versión no puede pasar de 60 caracteres.")
    private String version;
    private LocalDate lastDeploy;

    private String notes;
}
