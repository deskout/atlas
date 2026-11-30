package dev.deskout.atlas.work.tasks.model;

import lombok.Getter;
import lombok.Setter;

/** Filtros del tablero */
@Getter
@Setter
public class TaskFilter {
    private Long projectId;
    private Long assigneeId;
    private boolean unassigned;
    private String q;
    /** Esconde las hechas hace más de 14 días */
    private boolean hideOldDone = true;
    private boolean onlyOpen;
}
