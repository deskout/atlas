package dev.deskout.atlas.core.calendar;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SpanishHolidaysTest {

    @Test
    void easterSundays() {
        assertEquals(LocalDate.of(2025, 4, 20), SpanishHolidays.easterSunday(2025));
        assertEquals(LocalDate.of(2026, 4, 5), SpanishHolidays.easterSunday(2026));
        assertEquals(LocalDate.of(2027, 3, 28), SpanishHolidays.easterSunday(2027));
    }

    @Test
    void tenNationalHolidaysWithGoodFriday() {
        var days = SpanishHolidays.national(2026);
        assertEquals(10, days.size());
        assertEquals("Viernes Santo", days.get(LocalDate.of(2026, 4, 3)));
        assertTrue(days.containsKey(LocalDate.of(2026, 12, 25)));
    }
}
