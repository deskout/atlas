package dev.deskout.atlas.team.knowledge.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class Skill extends Core<Long> {

    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 80, message = "El nombre no puede pasar de 80 caracteres.")
    private String name;

    @Size(max = 80, message = "La categoría no puede pasar de 80 caracteres.")
    private String category;

    /** Solo lectura: personas activas con nivel >= 3 (la dominan) */
    private List<String> experts;
}
