package dev.deskout.atlas.core.calendar;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

/** Festivos nacionales comunes en España (los que cada comunidad traslada se añaden aparte). */
public final class SpanishHolidays {

    private SpanishHolidays() {
    }

    /** Domingo de Pascua (algoritmo anónimo gregoriano de Meeus/Jones/Butcher). */
    public static LocalDate easterSunday(int year) {
        int a = year % 19, b = year / 100, c = year % 100;
        int d = b / 4, e = b % 4;
        int f = (b + 8) / 25;
        int g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4, k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int month = (h + l - 7 * m + 114) / 31;
        int day = (h + l - 7 * m + 114) % 31 + 1;
        return LocalDate.of(year, month, day);
    }

    public static Map<LocalDate, String> national(int year) {
        Map<LocalDate, String> days = new LinkedHashMap<>();
        days.put(LocalDate.of(year, 1, 1), "Año Nuevo");
        days.put(LocalDate.of(year, 1, 6), "Epifanía del Señor");
        days.put(easterSunday(year).minusDays(2), "Viernes Santo");
        days.put(LocalDate.of(year, 5, 1), "Fiesta del Trabajo");
        days.put(LocalDate.of(year, 8, 15), "Asunción de la Virgen");
        days.put(LocalDate.of(year, 10, 12), "Fiesta Nacional de España");
        days.put(LocalDate.of(year, 11, 1), "Todos los Santos");
        days.put(LocalDate.of(year, 12, 6), "Día de la Constitución");
        days.put(LocalDate.of(year, 12, 8), "Inmaculada Concepción");
        days.put(LocalDate.of(year, 12, 25), "Navidad");
        return days;
    }
}
