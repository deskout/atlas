package dev.deskout.atlas.reminders.model;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ReminderRepeatTest {

    // Viernes 11/12/2026 a las 9:00
    private static final LocalDateTime FRIDAY_9 = LocalDateTime.of(2026, 12, 11, 9, 0);

    @Test
    void noRepeat() {
        assertNull(ReminderRepeat.NONE.nextAfter(FRIDAY_9, FRIDAY_9));
    }

    @Test
    void dailyKeepsTheHourAndSkipsMissedDays() {
        LocalDateTime monday10 = LocalDateTime.of(2026, 12, 14, 10, 0);
        assertEquals(LocalDateTime.of(2026, 12, 15, 9, 0), ReminderRepeat.DAILY.nextAfter(FRIDAY_9, monday10));
    }

    @Test
    void weekdaysJumpsTheWeekend() {
        assertEquals(LocalDateTime.of(2026, 12, 14, 9, 0), ReminderRepeat.WEEKDAYS.nextAfter(FRIDAY_9, FRIDAY_9));
    }

    @Test
    void weeklyAndMonthly() {
        assertEquals(LocalDateTime.of(2026, 12, 18, 9, 0), ReminderRepeat.WEEKLY.nextAfter(FRIDAY_9, FRIDAY_9));
        assertEquals(LocalDateTime.of(2027, 1, 11, 9, 0), ReminderRepeat.MONTHLY.nextAfter(FRIDAY_9, FRIDAY_9));
    }
}
