package dev.deskout.atlas.team.calendar.service;

import dev.deskout.atlas.core.calendar.WorkDays;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.absences.mapper.AbsenceMapper;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.calendar.model.Availability;
import dev.deskout.atlas.team.calendar.model.HolidayCalendar;
import dev.deskout.atlas.team.holidays.mapper.HolidayMapper;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Calendario laboral del equipo: festivos por persona, ausencias y capacidad.
 * Una ausencia "cuenta" si no está rechazada (las solicitadas se tratan como previstas).
 */
@Service
@AllArgsConstructor
public class CalendarService {

    private final HolidayMapper holidayMapper;
    private final AbsenceMapper absenceMapper;
    private final PersonMapper personMapper;

    public HolidayCalendar holidays(LocalDate from, LocalDate to) {
        return new HolidayCalendar(holidayMapper.findBetween(from, to));
    }

    public Map<Long, List<Absence>> absencesByPerson(LocalDate from, LocalDate to) {
        return absenceMapper.findBetween(from, to, null, false).stream()
                .collect(Collectors.groupingBy(Absence::getPersonId));
    }

    /** Días de no disponibilidad (festivos + ausencias) de una persona en el rango */
    public static Set<LocalDate> offDays(Collection<LocalDate> holidays, List<Absence> absences,
                                         LocalDate from, LocalDate to) {
        Set<LocalDate> off = new HashSet<>(holidays);
        for (Absence a : absences) {
            LocalDate start = a.getStartDate().isBefore(from) ? from : a.getStartDate();
            LocalDate end = a.getEndDate().isAfter(to) ? to : a.getEndDate();
            for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
                off.add(d);
            }
        }
        return off;
    }

    /**
     * Vacaciones (no rechazadas) imputadas a esos años, con sus días laborables rellenos.
     * Cuentan enteras para su año aunque caigan en el siguiente (días sobrantes).
     */
    public List<Absence> vacations(Collection<Integer> years, Long personId) {
        List<Absence> vacations = absenceMapper.findVacations(years, personId);
        fillWorkingDays(vacations);
        return vacations;
    }

    /** Cupo de vacaciones de una persona en un año: total, días gastados y restantes */
    public Map<String, Object> vacationBalance(Long personId, int year, Long excludeId) {
        Person person = personMapper.findById(personId);
        if (person == null) {
            throw new NotFoundException("La persona no existe.");
        }
        int used = vacations(List.of(year), personId).stream()
                .filter(a -> excludeId == null || !a.getId().equals(excludeId))
                .mapToInt(Absence::getWorkingDays)
                .sum();
        int total = person.getVacationDays() == null ? 0 : person.getVacationDays();
        return Map.of("year", year, "total", total, "used", used, "remaining", total - used);
    }

    /** Rellena los días laborables de cada ausencia según los festivos de su persona */
    public void fillWorkingDays(List<Absence> absences) {
        if (absences.isEmpty()) {
            return;
        }
        LocalDate from = absences.stream().map(Absence::getStartDate).min(Comparator.naturalOrder()).get();
        LocalDate to = absences.stream().map(Absence::getEndDate).max(Comparator.naturalOrder()).get();
        HolidayCalendar calendar = holidays(from, to);
        Map<Long, Person> people = peopleById(true);
        for (Absence a : absences) {
            Set<LocalDate> hol = calendar.namesFor(people.get(a.getPersonId())).keySet();
            a.setWorkingDays(WorkDays.count(a.getStartDate(), a.getEndDate(), hol));
        }
    }

    /** Días laborables de una persona entre dos fechas (sin contar sus ausencias) */
    public Map<String, Object> workingDays(Long personId, LocalDate from, LocalDate to) {
        Person person = personId == null ? null : peopleById(true).get(personId);
        Map<LocalDate, String> hol = holidays(from, to).namesFor(person);
        int weekdayHolidays = (int) hol.keySet().stream().filter(d -> !WorkDays.isWeekend(d)).count();
        return Map.of("workingDays", WorkDays.count(from, to, hol.keySet()), "holidays", weekdayHolidays);
    }

    /** Calendario de disponibilidad de las personas activas */
    public List<Availability> availability(LocalDate from, LocalDate to) {
        HolidayCalendar calendar = holidays(from, to);
        Map<Long, List<Absence>> absences = absenceMapper.findBetween(from, to, null, false).stream()
                .collect(Collectors.groupingBy(Absence::getPersonId));
        return personMapper.findRefs(false).stream()
                .map(p -> new Availability(p.getId(), p.getName(), calendar.namesFor(p),
                        absences.getOrDefault(p.getId(), List.of())))
                .toList();
    }

    public Map<Long, Person> peopleById(boolean includeInactive) {
        return personMapper.findRefs(includeInactive).stream()
                .collect(Collectors.toMap(Person::getId, Function.identity()));
    }
}
