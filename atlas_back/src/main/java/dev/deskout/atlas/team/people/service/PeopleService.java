package dev.deskout.atlas.team.people.service;

import dev.deskout.atlas.core.calendar.WorkDays;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.calendar.model.HolidayCalendar;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import dev.deskout.atlas.team.oneonones.model.OneOnOneStatus;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
@AllArgsConstructor
public class PeopleService {

    private final PersonMapper personMapper;
    private final CalendarService calendarService;

    public List<Person> getAll(boolean includeInactive) {
        LocalDate today = LocalDate.now();
        List<Person> people = personMapper.findAll(includeInactive);
        enrich(people, today);
        return people;
    }

    public Person getById(Long id) {
        LocalDate today = LocalDate.now();
        Person person = personMapper.findById(id);
        if (person == null) {
            throw new NotFoundException("La persona no existe.");
        }
        enrich(List.of(person), today);
        return person;
    }

    @Transactional
    public Person create(Person person) {
        normalize(person);
        personMapper.insert(person);
        return getById(person.getId());
    }

    @Transactional
    public Person update(Long id, Person person) {
        getById(id);
        person.setId(id);
        normalize(person);
        personMapper.update(person);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        // Ausencias, 1:1, skills e imputaciones se borran en cascada; sus tareas quedan sin asignar
        personMapper.delete(id);
    }

    /** Estado de hoy, vacaciones gastadas y estado del 1:1 (datos que dependen del calendario). */
    private void enrich(List<Person> people, LocalDate today) {
        LocalDate yearStart = today.withDayOfYear(1);
        LocalDate yearEnd = today.withDayOfYear(today.lengthOfYear());
        HolidayCalendar holidays = calendarService.holidays(yearStart, yearEnd);
        Map<Long, List<Absence>> absences = calendarService.absencesByPerson(yearStart, yearEnd);
        for (Person p : people) {
            List<Absence> own = absences.getOrDefault(p.getId(), List.of());
            Map<LocalDate, String> holidayNames = holidays.namesFor(p);
            Absence todayAbsence = own.stream()
                    .filter(a -> !a.getStartDate().isAfter(today) && !a.getEndDate().isBefore(today))
                    .findFirst().orElse(null);
            if (todayAbsence != null) {
                p.setTodayStatus(todayAbsence.getKind().getLabel());
            } else if (holidayNames.containsKey(today)) {
                p.setTodayStatus("Festivo: " + holidayNames.get(today));
            } else if (WorkDays.isWeekend(today)) {
                p.setTodayStatus("Fin de semana");
            } else {
                p.setTodayStatus("Disponible");
            }
            p.setAvailableToday(todayAbsence == null && !holidayNames.containsKey(today) && !WorkDays.isWeekend(today));
            p.setVacationUsed(calendarService.vacationDays(own, holidayNames.keySet(), yearStart, yearEnd));
            p.setOneOnOne(OneOnOneStatus.of(p.getLastOneOnOne(), p.getOneOnOneDays(), today));
        }
    }

    private void normalize(Person p) {
        p.setName(p.getName().trim());
        p.setEmail(blankToNull(p.getEmail()));
        p.setRole(blankToNull(p.getRole()));
        p.setSeniority(blankToNull(p.getSeniority()));
        p.setRegion(blankToNull(p.getRegion()));
        p.setCity(blankToNull(p.getCity()));
        p.setNotes(p.getNotes() == null ? "" : p.getNotes().trim());
    }

    static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
