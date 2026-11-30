package dev.deskout.atlas.team.calendar.model;

import dev.deskout.atlas.team.holidays.model.Holiday;
import dev.deskout.atlas.team.holidays.model.HolidayScope;
import dev.deskout.atlas.team.people.model.Person;

import java.text.Normalizer;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/** Festivos de un rango, resolubles por persona según su comunidad y su municipio. */
public class HolidayCalendar {

    private final List<Holiday> holidays;

    public HolidayCalendar(List<Holiday> holidays) {
        this.holidays = holidays;
    }

    public static boolean applies(Holiday h, Person p) {
        if (h.getScope() == HolidayScope.NATIONAL) {
            return true;
        }
        if (p == null) {
            return false;
        }
        String target = h.getScope() == HolidayScope.REGIONAL ? p.getRegion() : p.getCity();
        return target != null && !target.isBlank() && norm(target).equals(norm(h.getArea()));
    }

    /** Fecha -> nombre del festivo, solo los que le tocan a esa persona (null = solo nacionales) */
    public Map<LocalDate, String> namesFor(Person p) {
        Map<LocalDate, String> names = new TreeMap<>();
        for (Holiday h : holidays) {
            if (applies(h, p)) {
                names.put(h.getDay(), h.getName());
            }
        }
        return names;
    }

    /** Comparación sin mayúsculas ni tildes ("Cataluña" = "cataluna") */
    static String norm(String text) {
        if (text == null) {
            return "";
        }
        String decomposed = Normalizer.normalize(text.trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
    }
}
