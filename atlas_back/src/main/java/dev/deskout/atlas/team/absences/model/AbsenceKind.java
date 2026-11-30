package dev.deskout.atlas.team.absences.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public enum AbsenceKind {
    VACATION("Vacaciones"),
    SICK_LEAVE("Baja médica"),
    PERSONAL("Permiso"),
    TRAINING("Formación"),
    OTHER("Otro");

    private final String label;
}
