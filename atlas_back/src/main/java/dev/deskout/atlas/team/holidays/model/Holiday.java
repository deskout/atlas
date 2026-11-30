package dev.deskout.atlas.team.holidays.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class Holiday extends Core<Long> {

    @NotNull(message = "La fecha es obligatoria.")
    private LocalDate day;

    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 120, message = "El nombre no puede pasar de 120 caracteres.")
    private String name;

    @NotNull(message = "El ámbito es obligatorio.")
    private HolidayScope scope;

    /** Comunidad o municipio según el ámbito */
    @Size(max = 80, message = "La comunidad o el municipio es demasiado largo.")
    private String area;

    /** Solo lectura: personas activas a las que afecta */
    private List<String> affects;
    private boolean wholeTeam;
}
