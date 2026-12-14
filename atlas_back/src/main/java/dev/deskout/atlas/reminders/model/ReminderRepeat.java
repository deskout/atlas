package dev.deskout.atlas.reminders.model;

import java.time.DayOfWeek;
import java.time.LocalDateTime;

/** Cada cuánto se repite un recordatorio */
public enum ReminderRepeat {
    NONE,
    DAILY,
    /** De lunes a viernes */
    WEEKDAYS,
    WEEKLY,
    MONTHLY;

    /**
     * La siguiente vez después de {@code now}, contando desde {@code from} (no se salta la hora: si
     * avisaba a las 9:00, sigue a las 9:00). Sin repetición, null.
     */
    public LocalDateTime nextAfter(LocalDateTime from, LocalDateTime now) {
        if (this == NONE) {
            return null;
        }
        LocalDateTime next = step(from);
        while (!next.isAfter(now)) {
            next = step(next);
        }
        return next;
    }

    private LocalDateTime step(LocalDateTime t) {
        return switch (this) {
            case DAILY -> t.plusDays(1);
            case WEEKDAYS -> {
                LocalDateTime n = t.plusDays(1);
                while (n.getDayOfWeek() == DayOfWeek.SATURDAY || n.getDayOfWeek() == DayOfWeek.SUNDAY) {
                    n = n.plusDays(1);
                }
                yield n;
            }
            case WEEKLY -> t.plusWeeks(1);
            case MONTHLY -> t.plusMonths(1);
            case NONE -> throw new IllegalStateException("Sin repetición");
        };
    }
}
