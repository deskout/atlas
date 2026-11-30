package dev.deskout.atlas.team.calendar.model;

import dev.deskout.atlas.team.holidays.model.Holiday;
import dev.deskout.atlas.team.holidays.model.HolidayScope;
import dev.deskout.atlas.team.people.model.Person;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class HolidayCalendarTest {

    private static Holiday holiday(String day, HolidayScope scope, String area) {
        Holiday h = new Holiday();
        h.setDay(LocalDate.parse(day));
        h.setName(day);
        h.setScope(scope);
        h.setArea(area);
        return h;
    }

    private static Person person(String region, String city) {
        Person p = new Person();
        p.setRegion(region);
        p.setCity(city);
        return p;
    }

    @Test
    void eachPersonGetsTheirOwnHolidays() {
        HolidayCalendar calendar = new HolidayCalendar(List.of(
                holiday("2026-12-08", HolidayScope.NATIONAL, null),
                holiday("2026-09-11", HolidayScope.REGIONAL, "Cataluña"),
                holiday("2026-05-15", HolidayScope.LOCAL, "Madrid")));

        assertEquals(2, calendar.namesFor(person("Madrid", "Madrid")).size());
        // Sin tildes ni mayúsculas también vale
        assertEquals(2, calendar.namesFor(person("cataluna", "Barcelona")).size());
        assertEquals(1, calendar.namesFor(person(null, null)).size());
        assertEquals(1, calendar.namesFor(null).size());
    }
}
