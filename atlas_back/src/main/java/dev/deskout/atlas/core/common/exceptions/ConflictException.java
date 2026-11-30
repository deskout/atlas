package dev.deskout.atlas.core.common.exceptions;

import java.io.Serial;

/**
 * Se lanza cuando la operación choca con el estado actual de los datos.
 */
public class ConflictException extends CoreException {

    @Serial
    private static final long serialVersionUID = 1L;

    public ConflictException(String message) {
        super(message);
    }
}
