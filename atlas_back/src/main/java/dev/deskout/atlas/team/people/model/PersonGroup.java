package dev.deskout.atlas.team.people.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Grupo de personas que no son del equipo (Arquitectura, Clientes…): solo a modo de inventario. */
@Getter
@Setter
@NoArgsConstructor
public class PersonGroup extends Core<Long> {

    @NotBlank(message = "El nombre del grupo es obligatorio.")
    @Size(max = 80, message = "El nombre del grupo no puede pasar de 80 caracteres.")
    private String name;

    /**
     * Común: el grupo y sus personas son de todos los espacios (BD principal). Al guardar indica
     * dónde debe quedar: si cambia, el grupo se mueve con sus personas (y cambia de id).
     */
    private boolean common;

    /** Solo lectura: personas del grupo (activas o no) */
    private Integer peopleCount;
}
