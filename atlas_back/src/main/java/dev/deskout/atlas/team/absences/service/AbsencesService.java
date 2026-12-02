package dev.deskout.atlas.team.absences.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.absences.mapper.AbsenceMapper;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.absences.model.AbsenceKind;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@AllArgsConstructor
public class AbsencesService {

    private final AbsenceMapper absenceMapper;
    private final CalendarService calendarService;

    public List<Absence> getBetween(LocalDate from, LocalDate to, Long personId) {
        List<Absence> absences = absenceMapper.findBetween(from, to, personId, true);
        calendarService.fillWorkingDays(absences);
        return absences;
    }

    public Absence getById(Long id) {
        Absence absence = absenceMapper.findById(id);
        if (absence == null) {
            throw new NotFoundException("La ausencia no existe.");
        }
        calendarService.fillWorkingDays(List.of(absence));
        return absence;
    }

    /** Otras ausencias (no rechazadas) de la misma persona que se solapan con estas fechas */
    public List<Absence> overlapping(Long personId, LocalDate from, LocalDate to, Long excludeId) {
        return absenceMapper.findBetween(from, to, personId, false).stream()
                .filter(a -> excludeId == null || !a.getId().equals(excludeId))
                .toList();
    }

    @Transactional
    public Absence create(Absence absence) {
        validate(absence);
        absenceMapper.insert(absence);
        return getById(absence.getId());
    }

    @Transactional
    public Absence update(Long id, Absence absence) {
        getById(id);
        absence.setId(id);
        validate(absence);
        absenceMapper.update(absence);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        absenceMapper.delete(id);
    }

    private void validate(Absence absence) {
        if (absence.getEndDate().isBefore(absence.getStartDate())) {
            throw new BadRequestException("La fecha de fin es anterior a la de inicio.");
        }
        if (absence.getKind() != AbsenceKind.VACATION) {
            absence.setVacationYear(null);
        } else {
            int startYear = absence.getStartDate().getYear();
            if (absence.getVacationYear() == null) {
                absence.setVacationYear(startYear);
            } else if (absence.getVacationYear() != startYear && absence.getVacationYear() != startYear - 1) {
                throw new BadRequestException("Las vacaciones solo pueden ser del año en que empiezan o del anterior.");
            }
        }
        absence.setNotes(absence.getNotes() == null ? "" : absence.getNotes().trim());
    }
}
