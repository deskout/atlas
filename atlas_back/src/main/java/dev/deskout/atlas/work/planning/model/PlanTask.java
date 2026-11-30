package dev.deskout.atlas.work.planning.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** Parte de una tarea que cae en una celda de la planificación */
@Getter
@AllArgsConstructor
public class PlanTask {
    private final Long taskId;
    private final String label;
    private final double hours;
}
