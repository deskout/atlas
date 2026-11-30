package dev.deskout.atlas.work.planning.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

@Getter
@AllArgsConstructor
public class Plan {
    /** Lunes de cada semana del horizonte; después van las columnas LATER y NO_DATE */
    private final List<LocalDate> weeks;
    private final List<PlanRow> rows;
    /** Tareas abiertas sin estimación (no se pueden repartir) */
    private final int unestimated;
    /** Personas por encima de su capacidad en alguna semana */
    private final List<String> overloaded;
}
