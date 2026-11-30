package dev.deskout.atlas.core.common.exceptions;

import java.io.Serial;

/**
 * Excepción base de la aplicación. El resto de excepciones de negocio la extienden.
 */
public class CoreException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public CoreException(String message) {
        super(message);
    }
}
