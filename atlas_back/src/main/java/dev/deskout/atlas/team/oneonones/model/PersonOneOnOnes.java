package dev.deskout.atlas.team.oneonones.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** Persona activa con el estado de sus 1:1 (lista de la izquierda de la pantalla de 1:1) */
@Getter
@AllArgsConstructor
public class PersonOneOnOnes {
    private final Long personId;
    private final String name;
    private final Integer frequencyDays;
    private final OneOnOneStatus status;
}
