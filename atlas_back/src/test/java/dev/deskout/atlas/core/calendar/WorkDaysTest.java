package dev.deskout.atlas.core.calendar;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

class WorkDaysTest {

    @Test
    void countsWeekdaysWithoutHolidays() {
        // Diciembre de 2026: 23 días entre semana, menos la Inmaculada (martes 8) y Navidad (viernes 25)
        LocalDate from = LocalDate.of(2026, 12, 1);
        LocalDate to = LocalDate.of(2026, 12, 31);
        Set<LocalDate> holidays = Set.of(LocalDate.of(2026, 12, 6), LocalDate.of(2026, 12, 8), LocalDate.of(2026, 12, 25));
        assertEquals(23, WorkDays.count(from, to, Set.of()));
        assertEquals(21, WorkDays.count(from, to, holidays));
    }

    @Test
    void capacityIsWeeklyHoursPerWorkingDay() {
        LocalDate monday = LocalDate.of(2026, 12, 7);
        assertEquals(32.0, WorkDays.capacity(40, monday, monday.plusDays(6), Set.of(LocalDate.of(2026, 12, 8))));
        assertEquals(21.0, WorkDays.capacity(35, monday, monday.plusDays(6),
                Set.of(LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 8))));
    }

    @Test
    void fortyThreeHourWeekIsNineHoursMondayToThursdayAndSevenOnFriday() {
        LocalDate monday = LocalDate.of(2026, 12, 7);
        assertEquals(43.0, WorkDays.capacity(43, monday, monday.plusDays(6), Set.of()));
        // Sin el martes 8 (festivo): 3 × 9 + 7
        assertEquals(34.0, WorkDays.capacity(43, monday, monday.plusDays(6), Set.of(LocalDate.of(2026, 12, 8))));
        // Sólo el viernes
        assertEquals(7.0, WorkDays.capacity(43, monday.plusDays(4), monday.plusDays(4), Set.of()));
    }

    @Test
    void emptyRangeHasNoDays() {
        assertEquals(0, WorkDays.count(LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 1), Set.of()));
    }

    @Test
    void mondayOfWeek() {
        assertEquals(LocalDate.of(2026, 11, 30), WorkDays.monday(LocalDate.of(2026, 12, 6)));
        assertEquals(LocalDate.of(2026, 11, 30), WorkDays.monday(LocalDate.of(2026, 11, 30)));
    }
}
