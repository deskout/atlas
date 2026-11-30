package dev.deskout.atlas.core.calendar;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Cálculos de días laborables (lunes a viernes, sin festivos ni días de ausencia). */
public final class WorkDays {

    private WorkDays() {
    }

    public static boolean isWeekend(LocalDate day) {
        DayOfWeek dow = day.getDayOfWeek();
        return dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY;
    }

    public static LocalDate monday(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    /** Días laborables entre dos fechas, ambas incluidas, descontando los días de {@code off}. */
    public static List<LocalDate> available(LocalDate from, LocalDate to, Collection<LocalDate> off) {
        Set<LocalDate> excluded = off instanceof Set<LocalDate> set ? set : new HashSet<>(off);
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            if (!isWeekend(d) && !excluded.contains(d)) {
                days.add(d);
            }
        }
        return days;
    }

    public static int count(LocalDate from, LocalDate to, Collection<LocalDate> off) {
        return from.isAfter(to) ? 0 : available(from, to, off).size();
    }

    /** Horas disponibles: jornada semanal / 5 por cada día laborable libre. */
    public static double capacity(double weeklyHours, LocalDate from, LocalDate to, Collection<LocalDate> off) {
        return round(count(from, to, off) * weeklyHours / 5.0);
    }

    public static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
