package dev.deskout.atlas.work.applications.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Enlace de una aplicación: Jira, Confluence, Sonar, Grafana… */
@Getter
@Setter
@NoArgsConstructor
public class AppLink {

    @NotBlank(message = "El enlace necesita un nombre.")
    @Size(max = 120, message = "El nombre de un enlace no puede pasar de 120 caracteres.")
    private String label;

    @NotBlank(message = "El enlace necesita una URL.")
    private String url;
}
