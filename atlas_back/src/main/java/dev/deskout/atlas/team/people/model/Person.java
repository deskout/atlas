package dev.deskout.atlas.team.people.model;

import dev.deskout.atlas.core.common.model.Core;
import dev.deskout.atlas.team.oneonones.model.OneOnOneStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Persona del equipo. Si deja el equipo se marca como inactiva (borrarla se lleva todo su historial). */
@Getter
@Setter
@NoArgsConstructor
public class Person extends Core<Long> {

    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 120, message = "El nombre no puede pasar de 120 caracteres.")
    private String name;

    @Email(message = "El email no es válido.")
    @Size(max = 200, message = "El email es demasiado largo.")
    private String email;

    @Size(max = 120, message = "El rol es demasiado largo.")
    private String role;

    @Size(max = 40, message = "El nivel es demasiado largo.")
    private String seniority;

    private LocalDate startDate;

    @NotNull(message = "La jornada es obligatoria.")
    @DecimalMin(value = "0", message = "La jornada no puede ser negativa.")
    @DecimalMax(value = "60", message = "La jornada no puede pasar de 60 h.")
    private Double weeklyHours;

    @NotNull(message = "Los días de vacaciones son obligatorios.")
    @Min(value = 0, message = "Los días de vacaciones no pueden ser negativos.")
    @Max(value = 60, message = "Demasiados días de vacaciones.")
    private Integer vacationDays;

    /** Comunidad autónoma (festivos autonómicos) */
    @Size(max = 80, message = "La comunidad es demasiado larga.")
    private String region;

    /** Municipio (festivos locales) */
    @Size(max = 80, message = "El municipio es demasiado largo.")
    private String city;

    @NotNull(message = "La frecuencia de 1:1 es obligatoria.")
    @Min(value = 1, message = "La frecuencia de 1:1 debe ser de al menos 1 día.")
    @Max(value = 180, message = "La frecuencia de 1:1 no puede pasar de 180 días.")
    private Integer oneOnOneDays;

    private boolean active = true;

    /** Superior (jefe, responsable): sale en Personas y Ausencias, pero no en el equipo del Panel */
    private boolean superior;

    private String notes;

    /** Solo lectura */
    private Integer doingCount;
    private Integer openCount;
    private LocalDate lastOneOnOne;
    private OneOnOneStatus oneOnOne;
    /** Vacaciones (aprobadas o solicitadas) en días laborables del año en curso */
    private Integer vacationUsed;
    /** "Disponible", "Vacaciones", "Festivo: …" */
    private String todayStatus;
    private boolean availableToday;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
