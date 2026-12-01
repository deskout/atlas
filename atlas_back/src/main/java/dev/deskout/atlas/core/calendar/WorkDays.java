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

    /** Horas disponibles: la suma de las horas de cada día laborable libre según la jornada semanal. */
    public static double capacity(double weeklyHours, LocalDate from, LocalDate to, Collection<LocalDate> off) {
        if (from.isAfter(to)) {
            return 0;
        }
        double total = 0;
        for (LocalDate d : available(from, to, off)) {
            total += hoursOn(weeklyHours, d.getDayOfWeek());
        }
        return round(total);
    }

    /**
     * Horas de un día laborable. La jornada de 43 h es de 9 h de lunes a jueves y 7 h el viernes;
     * el resto de jornadas se reparten a partes iguales entre los cinco días.
     */
    public static double hoursOn(double weeklyHours, DayOfWeek day) {
        if (weeklyHours == 43) {
            return day == DayOfWeek.FRIDAY ? 7 : 9;
        }
        return weeklyHours / 5.0;
    }

    public static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
