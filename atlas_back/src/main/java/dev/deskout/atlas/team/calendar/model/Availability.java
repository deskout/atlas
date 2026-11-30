package dev.deskout.atlas.team.calendar.model;

import dev.deskout.atlas.team.absences.model.Absence;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Fila del calendario de disponibilidad: una persona con sus festivos y ausencias del rango. */
@Getter
@AllArgsConstructor
public class Availability {
    private final Long personId;
    private final String name;
    private final Map<LocalDate, String> holidays;
    private final List<Absence> absences;
}
