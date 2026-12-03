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

    @Size(max = 255, message = "El servidor no puede pasar de 255 caracteres.")
    private String host;
    @Size(max = 64, message = "La IP no puede pasar de 64 caracteres.")
    private String ip;
    @Size(max = 20, message = "El puerto no puede pasar de 20 caracteres.")
    private String port;
    private String deployPath;

    @Size(max = 60, message = "El motor de BD no puede pasar de 60 caracteres.")
    private String dbEngine;
    @Size(max = 255, message = "El servidor de BD no puede pasar de 255 caracteres.")
    private String dbHost;
    @Size(max = 120, message = "El nombre de la BD no puede pasar de 120 caracteres.")
    private String dbName;
    @Size(max = 120, message = "El esquema no puede pasar de 120 caracteres.")
    private String dbSchema;

    /** Con back y front separados, los del back */
    private String logsPath;
    /** Solo con back y front separados */
    private String frontLogsPath;

    @Size(max = 60, message = "La versión no puede pasar de 60 caracteres.")
    private String version;
    private LocalDate lastDeploy;

    private String notes;
}
