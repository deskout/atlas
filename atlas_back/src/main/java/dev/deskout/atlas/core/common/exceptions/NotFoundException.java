package dev.deskout.atlas.core.common.exceptions;

import java.io.Serial;

/**
 * Se lanza cuando un recurso no existe.
 */
public class NotFoundException extends CoreException {

    @Serial
    private static final long serialVersionUID = 1L;

    public NotFoundException(String message) {
        super(message);
    }
}
