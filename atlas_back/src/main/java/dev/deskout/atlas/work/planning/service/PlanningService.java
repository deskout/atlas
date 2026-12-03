package dev.deskout.atlas.work.planning.service;

import dev.deskout.atlas.core.calendar.WorkDays;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.calendar.model.HolidayCalendar;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import dev.deskout.atlas.work.planning.model.Plan;
import dev.deskout.atlas.work.planning.model.PlanCell;
import dev.deskout.atlas.work.planning.model.PlanRow;
import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.service.TasksService;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Carga semanal del equipo. Las horas pendientes de cada tarea (estimación - imputado) se reparten
 * a partes iguales entre los días laborables de su asignado, desde el inicio previsto (o hoy) hasta
 * la fecha límite. Las vencidas caen hoy. La capacidad descuenta festivos y ausencias, y la semana
 * en curso solo cuenta desde hoy.
 */
@Service
@AllArgsConstructor
public class PlanningService {

    public static final String LATER = "LATER";
    public static final String NO_DATE = "NO_DATE";

    private final TasksService tasksService;
    private final PersonMapper personMapper;
    private final CalendarService calendarService;

    public Plan build(LocalDate from, int weeks) {
        return build(from, weeks, LocalDate.now());
    }

    Plan build(LocalDate from, int nWeeks, LocalDate today) {
        LocalDate firstMonday = WorkDays.monday(from);
        List<LocalDate> weeks = new ArrayList<>();
        for (int i = 0; i < nWeeks; i++) {
            weeks.add(firstMonday.plusWeeks(i));
        }
        LocalDate lastMonday = weeks.get(weeks.size() - 1);
        LocalDate rangeStart = firstMonday.isBefore(today) ? firstMonday : today;
        LocalDate rangeEnd = (lastMonday.plusDays(6).isAfter(today) ? lastMonday.plusDays(6) : today).plusDays(366);

        // Los superiores no son parte del equipo: no tienen fila en la planificación
        List<Person> people = personMapper.findRefs(false).stream().filter(p -> !p.isSuperior()).toList();
        HolidayCalendar holidays = calendarService.holidays(rangeStart, rangeEnd);
        Map<Long, List<Absence>> absences = calendarService.absencesByPerson(rangeStart, rangeEnd);
        Map<Long, Set<LocalDate>> offDays = new HashMap<>();
        for (Person p : people) {
            offDays.put(p.getId(), CalendarService.offDays(holidays.namesFor(p).keySet(),
                    absences.getOrDefault(p.getId(), List.of()), rangeStart, rangeEnd));
        }

        // Celdas: persona -> columna -> celda (personId null = sin asignar)
        Map<Long, Map<String, PlanCell>> grid = new LinkedHashMap<>();
        for (Person p : people) {
            Map<String, PlanCell> row = newRow(weeks);
            for (LocalDate w : weeks) {
                LocalDate start = w.isBefore(today) ? today : w;
                LocalDate end = w.plusDays(6);
                row.get(w.toString()).setCapacity(start.isAfter(end) ? 0
                        : WorkDays.capacity(p.getWeeklyHours(), start, end, offDays.get(p.getId())));
            }
            grid.put(p.getId(), row);
        }

        TaskFilter filter = new TaskFilter();
        filter.setOnlyOpen(true);
        filter.setHideOldDone(false);
        int unestimated = 0;
        for (Task t : tasksService.getAll(filter)) {
            Long pid = t.getAssigneeId();
            if (pid != null && !grid.containsKey(pid)) {
                continue; // asignada a alguien inactivo o a un superior
            }
            if (t.getEstimateHours() == null || t.getEstimateHours() <= 0) {
                unestimated++;
                continue;
            }
            double remaining = t.getEstimateHours();
            Map<String, PlanCell> row = grid.computeIfAbsent(pid, k -> newRow(weeks));
            String label = t.getProjectCode() + "-" + t.getId() + " " + t.getTitle();
            if (t.getDueDate() == null) {
                row.get(NO_DATE).add(t.getId(), label, remaining);
                continue;
            }
            LocalDate start = t.getStartDate() != null && t.getStartDate().isAfter(today) ? t.getStartDate() : today;
            LocalDate end = t.getDueDate().isBefore(start) ? start : t.getDueDate();
            List<LocalDate> days = WorkDays.available(start, end, pid == null ? Set.of() : offDays.get(pid));
            if (days.isEmpty()) {
                days = List.of(start);
            }
            double perDay = remaining / days.size();
            Map<String, Double> byColumn = new LinkedHashMap<>();
            for (LocalDate d : days) {
                LocalDate monday = WorkDays.monday(d);
                String key = monday.isBefore(firstMonday) ? null
                        : monday.isAfter(lastMonday) ? LATER : monday.toString();
                if (key != null) { // lo anterior al horizonte visible no se pinta
                    byColumn.merge(key, perDay, Double::sum);
                }
            }
            byColumn.forEach((key, hours) -> row.get(key).add(t.getId(), label, hours));
        }

        List<PlanRow> rows = new ArrayList<>();
        List<String> overloaded = new ArrayList<>();
        for (Person p : people) {
            List<PlanCell> cells = new ArrayList<>(grid.get(p.getId()).values());
            cells.forEach(PlanningService::roundCell);
            rows.add(new PlanRow(p.getId(), p.getName(), cells));
            boolean over = cells.stream().filter(c -> !c.getKey().equals(LATER) && !c.getKey().equals(NO_DATE))
                    .anyMatch(PlanCell::isOverloaded);
            if (over) {
                overloaded.add(p.getName());
            }
        }
        if (grid.containsKey(null)) {
            List<PlanCell> cells = new ArrayList<>(grid.get(null).values());
            cells.forEach(PlanningService::roundCell);
            rows.add(new PlanRow(null, "Sin asignar", cells));
        }
        return new Plan(weeks, rows, unestimated, overloaded);
    }

    private static Map<String, PlanCell> newRow(List<LocalDate> weeks) {
        Map<String, PlanCell> row = new LinkedHashMap<>();
        weeks.forEach(w -> row.put(w.toString(), new PlanCell(w.toString())));
        row.put(LATER, new PlanCell(LATER));
        row.put(NO_DATE, new PlanCell(NO_DATE));
        return row;
    }

    private static void roundCell(PlanCell c) {
        c.setAssigned(Math.round(c.getAssigned() * 10) / 10.0);
        c.getTasks().sort((a, b) -> Double.compare(b.getHours(), a.getHours()));
    }
}
