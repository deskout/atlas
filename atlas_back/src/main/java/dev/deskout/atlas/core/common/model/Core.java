package dev.deskout.atlas.core.common.model;

import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serial;
import java.io.Serializable;

/**
 * Dto base de la aplicación, todos los demás dtos deben extender de esta clase.
 * Usa un tipo genérico <code>E</code> para determinar el tipo del id.
 */
@EqualsAndHashCode
@NoArgsConstructor
@Getter
@Setter
public abstract class Core<E extends Serializable> implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private E id;
}
