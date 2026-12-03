package dev.deskout.atlas.team.oneonones.model;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class OneOnOneStatusTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 30);

    @Test
    void neverHadOne() {
        OneOnOneStatus s = OneOnOneStatus.of(null, 14, TODAY);
        assertEquals("Nunca", s.getLabel());
        assertTrue(s.isPending());
        assertEquals(TODAY, s.getNextDue());
    }

    @Test
    void overdueThisWeekAndUpToDate() {
        assertEquals("Pendiente (6 d)", OneOnOneStatus.of(TODAY.minusDays(20), 14, TODAY).getLabel());
        OneOnOneStatus soon = OneOnOneStatus.of(TODAY.minusDays(10), 14, TODAY);
        assertEquals("Esta semana", soon.getLabel());
        assertFalse(soon.isPending());
        assertEquals("Al día", OneOnOneStatus.of(TODAY.minusDays(2), 14, TODAY).getLabel());
    }

    @Test
    void zeroFrequencyMeansNoOneOnOnes() {
        for (LocalDate last : new LocalDate[] {null, TODAY.minusDays(400)}) {
            OneOnOneStatus s = OneOnOneStatus.of(last, 0, TODAY);
            assertEquals("Sin 1:1", s.getLabel());
            assertFalse(s.isPending());
            assertEquals(null, s.getNextDue());
        }
    }
}
