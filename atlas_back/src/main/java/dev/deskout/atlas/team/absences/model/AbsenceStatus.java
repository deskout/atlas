package dev.deskout.atlas.team.absences.model;

/** Las rechazadas se guardan como histórico pero no cuentan como ausencia. */
public enum AbsenceStatus {
    REQUESTED,
    APPROVED,
    REJECTED
}
