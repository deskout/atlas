package dev.deskout.atlas.team.people.service;

import dev.deskout.atlas.core.calendar.WorkDays;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.calendar.model.HolidayCalendar;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import dev.deskout.atlas.team.oneonones.model.OneOnOneStatus;
import dev.deskout.atlas.team.people.mapper.CommonPeopleMapper;
import dev.deskout.atlas.team.people.mapper.PersonGroupMapper;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import java.util.Locale;
import java.util.Map;

/**
 * Personas. Las del Equipo y las de los grupos normales viven en la BD del espacio abierto; las de
 * los grupos Comunes, en la BD principal (las ven todos los espacios). Solo el Equipo cuenta para la
 * lógica. Pasar de un lado a otro es borrar en una BD y crear en la otra: lo que la persona tuviera
 * asociado en el espacio (ausencias, 1:1, skills, tareas) se pierde.
 */
@Service
public class PeopleService {

    private final PersonMapper personMapper;
    private final PersonGroupMapper groupMapper;
    private final CommonPeopleMapper commonMapper;
    private final CalendarService calendarService;
    /** Operaciones en la BD principal; se lanzan las últimas para que, si fallan, se deshaga lo del espacio */
    private final TransactionTemplate sharedTx;

    public PeopleService(PersonMapper personMapper,
                         PersonGroupMapper groupMapper,
                         CommonPeopleMapper commonMapper,
                         CalendarService calendarService,
                         @Qualifier("sharedTransactionManager") PlatformTransactionManager sharedTransactionManager) {
        this.personMapper = personMapper;
        this.groupMapper = groupMapper;
        this.commonMapper = commonMapper;
        this.calendarService = calendarService;
        this.sharedTx = new TransactionTemplate(sharedTransactionManager);
    }

    /** Personas del equipo */
    public List<Person> getAll(boolean includeInactive) {
        return getAll(includeInactive, null, false);
    }

    /** Personas de un grupo (común o del espacio); groupId null = las del equipo */
    public List<Person> getAll(boolean includeInactive, Long groupId, boolean common) {
        if (common) {
            if (groupId == null) {
                throw new BadRequestException("Falta el grupo Común.");
            }
            return commonMapper.findPeople(groupId, includeInactive);
        }
        LocalDate today = LocalDate.now();
        List<Person> people = personMapper.findAll(includeInactive, groupId);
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

    public Person getCommon(Long id) {
        Person person = commonMapper.findPersonById(id);
        if (person == null) {
            throw new NotFoundException("La persona no existe.");
        }
        return person;
    }

    @Transactional
    public Person create(Person person) {
        normalize(person);
        check(person);
        if (person.isCommon()) {
            sharedTx.executeWithoutResult(s -> commonMapper.insertPerson(person));
            return getCommon(person.getId());
        }
        personMapper.insert(person);
        return getById(person.getId());
    }

    /** sourceCommon: dónde está ahora; person.common: dónde debe quedar (si cambia, se mueve) */
    @Transactional
    public Person update(Long id, boolean sourceCommon, Person person) {
        if (sourceCommon) {
            getCommon(id);
        } else {
            getById(id);
        }
        normalize(person);
        boolean move = person.isCommon() != sourceCommon;
        person.setId(move ? null : id);
        check(person);

        if (!move) {
            if (sourceCommon) {
                sharedTx.executeWithoutResult(s -> commonMapper.updatePerson(person));
                return getCommon(id);
            }
            personMapper.update(person);
            return getById(id);
        }
        if (sourceCommon) {
            // Común → espacio: se crea aquí y se borra de la parte común (lo último)
            personMapper.insert(person);
            sharedTx.executeWithoutResult(s -> commonMapper.deletePerson(id));
            return getById(person.getId());
        }
        // Espacio → común: se borra aquí (con su historial) y se crea en la parte común (lo último)
        personMapper.delete(id);
        sharedTx.executeWithoutResult(s -> commonMapper.insertPerson(person));
        return getCommon(person.getId());
    }

    @Transactional
    public void delete(Long id, boolean common) {
        if (common) {
            getCommon(id);
            sharedTx.executeWithoutResult(s -> commonMapper.deletePerson(id));
            return;
        }
        getById(id);
        // Ausencias, 1:1, skills e imputaciones se borran en cascada; sus tareas quedan sin asignar
        personMapper.delete(id);
    }

    /** Grupo existente en su ámbito y expediente sin repetir en su ámbito */
    private void check(Person p) {
        if (p.isCommon()) {
            if (p.getGroupId() == null || commonMapper.findGroupById(p.getGroupId()) == null) {
                throw new BadRequestException("El grupo Común no existe.");
            }
            if (p.getFileNumber() != null && commonMapper.existsFileNumber(p.getFileNumber(), p.getId())) {
                throw new ConflictException("Ya hay otra persona común con el expediente " + p.getFileNumber() + ".");
            }
            return;
        }
        if (p.getGroupId() != null && groupMapper.findById(p.getGroupId()) == null) {
            throw new BadRequestException("El grupo no existe.");
        }
        if (p.getFileNumber() != null && personMapper.existsFileNumber(p.getFileNumber(), p.getId())) {
            throw new ConflictException("Ya hay otra persona con el expediente " + p.getFileNumber() + ".");
        }
    }

    /**
     * Estado de hoy, vacaciones gastadas y estado del 1:1 (datos que dependen del calendario).
     * Solo para las personas del equipo: las de otros grupos son informativas.
     */
    private void enrich(List<Person> people, LocalDate today) {
        people = people.stream().filter(p -> p.getGroupId() == null).toList();
        if (people.isEmpty()) {
            return;
        }
        LocalDate yearStart = today.withDayOfYear(1);
        LocalDate yearEnd = today.withDayOfYear(today.lengthOfYear());
        HolidayCalendar holidays = calendarService.holidays(yearStart, yearEnd);
        Map<Long, List<Absence>> absences = calendarService.absencesByPerson(yearStart, yearEnd);
        int year = today.getYear();
        Map<Long, List<Absence>> vacations = calendarService.vacations(List.of(year - 1, year), null).stream()
                .collect(Collectors.groupingBy(Absence::getPersonId));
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
            List<Absence> ownVacations = vacations.getOrDefault(p.getId(), List.of());
            p.setVacationUsed(vacationDays(ownVacations, year));
            // El año anterior solo interesa si se están cogiendo días sobrantes de ese año
            boolean carriesOver = ownVacations.stream()
                    .anyMatch(a -> a.getVacationYear() == year - 1 && a.getEndDate().getYear() == year);
            p.setPreviousVacationUsed(carriesOver ? vacationDays(ownVacations, year - 1) : null);
            p.setOneOnOne(OneOnOneStatus.of(p.getLastOneOnOne(), p.getOneOnOneDays(), today));
        }
    }

    private static int vacationDays(List<Absence> vacations, int year) {
        return vacations.stream().filter(a -> a.getVacationYear() == year).mapToInt(Absence::getWorkingDays).sum();
    }

    private void normalize(Person p) {
        p.setName(p.getName().trim());
        String fileNumber = blankToNull(p.getFileNumber());
        p.setFileNumber(fileNumber == null ? null : fileNumber.toUpperCase(Locale.ROOT));
        if (p.getGroupId() != null || p.isCommon()) {
            // Fuera del equipo no hay superiores (ni 1:1, ni Panel)
            p.setSuperior(false);
        }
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
