package dev.deskout.atlas.team.holidays.service;

import dev.deskout.atlas.core.calendar.SpanishHolidays;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.calendar.model.HolidayCalendar;
import dev.deskout.atlas.team.holidays.mapper.HolidayMapper;
import dev.deskout.atlas.team.holidays.model.Holiday;
import dev.deskout.atlas.team.holidays.model.HolidayScope;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@AllArgsConstructor
public class HolidaysService {

    private final HolidayMapper holidayMapper;
    private final PersonMapper personMapper;

    public List<Holiday> getYear(int year) {
        List<Holiday> holidays = holidayMapper.findBetween(LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31));
        List<Person> people = personMapper.findRefs(false);
        for (Holiday h : holidays) {
            List<String> affected = people.stream()
                    .filter(p -> HolidayCalendar.applies(h, p))
                    .map(Person::getName)
                    .toList();
            h.setAffects(affected);
            h.setWholeTeam(!people.isEmpty() && affected.size() == people.size());
        }
        return holidays;
    }

    public Holiday getById(Long id) {
        Holiday holiday = holidayMapper.findById(id);
        if (holiday == null) {
            throw new NotFoundException("El festivo no existe.");
        }
        return holiday;
    }

    @Transactional("sharedTransactionManager")
    public Holiday create(Holiday holiday) {
        normalize(holiday);
        holidayMapper.insert(holiday);
        return getById(holiday.getId());
    }

    @Transactional("sharedTransactionManager")
    public Holiday update(Long id, Holiday holiday) {
        getById(id);
        holiday.setId(id);
        normalize(holiday);
        holidayMapper.update(holiday);
        return getById(id);
    }

    @Transactional("sharedTransactionManager")
    public void delete(Long id) {
        getById(id);
        holidayMapper.delete(id);
    }

    /** Añade los festivos nacionales del año que falten. Devuelve cuántos se han añadido. */
    @Transactional("sharedTransactionManager")
    public int loadNational(int year) {
        Set<LocalDate> existing = holidayMapper.findBetween(LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31))
                .stream()
                .filter(h -> h.getScope() == HolidayScope.NATIONAL)
                .map(Holiday::getDay)
                .collect(Collectors.toSet());
        int added = 0;
        for (Map.Entry<LocalDate, String> e : SpanishHolidays.national(year).entrySet()) {
            if (!existing.contains(e.getKey())) {
                Holiday h = new Holiday();
                h.setDay(e.getKey());
                h.setName(e.getValue());
                h.setScope(HolidayScope.NATIONAL);
                holidayMapper.insert(h);
                added++;
            }
        }
        return added;
    }

    private void normalize(Holiday h) {
        h.setName(h.getName().trim());
        if (h.getScope() == HolidayScope.NATIONAL) {
            h.setArea(null);
        } else if (h.getArea() == null || h.getArea().isBlank()) {
            throw new BadRequestException("Indica la comunidad o el municipio del festivo.");
        } else {
            h.setArea(h.getArea().trim());
        }
    }
}
