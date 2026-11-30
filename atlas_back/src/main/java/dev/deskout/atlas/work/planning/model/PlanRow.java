package dev.deskout.atlas.work.planning.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

/** Una persona (o "sin asignar", personId null) con sus celdas en el orden de las columnas */
@Getter
@AllArgsConstructor
public class PlanRow {
    private final Long personId;
    private final String name;
    private final List<PlanCell> cells;
}
