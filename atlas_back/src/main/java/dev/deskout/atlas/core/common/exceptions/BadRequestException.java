package dev.deskout.atlas.core.common.exceptions;

import java.io.Serial;

/**
 * Se lanza cuando la petición del cliente no es válida.
 */
public class BadRequestException extends CoreException {

    @Serial
    private static final long serialVersionUID = 1L;

    public BadRequestException(String message) {
        super(message);
    }
}
