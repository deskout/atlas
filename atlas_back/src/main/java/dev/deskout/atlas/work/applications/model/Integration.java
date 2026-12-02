package dev.deskout.atlas.work.applications.model;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Una aplicación llama a otra. En "outgoing" la otra es el destino; en "incoming", el origen.
 * {@code otherId} es siempre la otra aplicación.
 */
@Getter
@Setter
@NoArgsConstructor
public class Integration {

    @NotNull(message = "Falta la aplicación de la integración.")
    private Long otherId;

    @NotNull(message = "Falta el tipo de integración.")
    private IntegrationKind kind;

    private String description;

    /** Solo lectura */
    private String otherCode;
    private String otherName;
}
