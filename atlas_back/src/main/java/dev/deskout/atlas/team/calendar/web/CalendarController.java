package dev.deskout.atlas.team.calendar.web;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.team.calendar.model.Availability;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import lombok.AllArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/calendar")
@AllArgsConstructor
public class CalendarController {

    private final CalendarService calendarService;

    @GetMapping(value = "/availability", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Availability> availability(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        checkRange(from, to);
        return calendarService.availability(from, to);
    }

    @GetMapping(value = "/working-days", produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> workingDays(@RequestParam(required = false) Long personId,
                                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        checkRange(from, to);
        return calendarService.workingDays(personId, from, to);
    }

    @GetMapping(value = "/vacation-balance", produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> vacationBalance(@RequestParam Long personId, @RequestParam int year,
                                               @RequestParam(required = false) Long excludeId) {
        return calendarService.vacationBalance(personId, year, excludeId);
    }

    private static void checkRange(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > 400) {
            throw new BadRequestException("El rango de fechas no es válido.");
        }
    }
}
