package dev.deskout.atlas.team.oneonones.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Cuándo toca el siguiente 1:1 de una persona según su frecuencia. */
@Getter
@AllArgsConstructor
public class OneOnOneStatus {

    private final LocalDate last;
    private final LocalDate nextDue;
    /** Mayor que 0: días de retraso; 0 o menos: faltan -n días */
    private final long daysOverdue;
    private final String label;
    private final boolean pending;

    public static OneOnOneStatus of(LocalDate last, Integer frequencyDays, LocalDate today) {
        int freq = frequencyDays == null ? 30 : frequencyDays;
        if (freq == 0) {
            // Sin seguimiento de 1:1: nunca toca ni está pendiente
            return new OneOnOneStatus(last, null, 0, "Sin 1:1", false);
        }
        LocalDate next = last == null ? today : last.plusDays(freq);
        long overdue = ChronoUnit.DAYS.between(next, today);
        String label;
        if (last == null) {
            label = "Nunca";
        } else if (overdue > 0) {
            label = "Pendiente (" + overdue + " d)";
        } else if (overdue > -7) {
            label = "Esta semana";
        } else {
            label = "Al día";
        }
        return new OneOnOneStatus(last, next, overdue, label, last == null || overdue > 0);
    }
}
