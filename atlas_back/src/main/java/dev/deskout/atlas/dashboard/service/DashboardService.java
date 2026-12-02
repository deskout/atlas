package dev.deskout.atlas.dashboard.service;

import dev.deskout.atlas.dashboard.model.Dashboard;
import dev.deskout.atlas.team.absences.mapper.AbsenceMapper;
import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.absences.model.AbsenceStatus;
import dev.deskout.atlas.team.calendar.service.CalendarService;
import dev.deskout.atlas.team.knowledge.service.SkillsService;
import dev.deskout.atlas.team.people.model.Person;
import dev.deskout.atlas.team.people.service.PeopleService;
import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.model.TaskStatus;
import dev.deskout.atlas.work.tasks.service.TasksService;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@AllArgsConstructor
public class DashboardService {

    private final PeopleService peopleService;
    private final TasksService tasksService;
    private final AbsenceMapper absenceMapper;
    private final CalendarService calendarService;
    private final SkillsService skillsService;

    public Dashboard build() {
        LocalDate today = LocalDate.now();
        // Los superiores no son parte del equipo: no salen en el trabajo, la disponibilidad ni los 1:1 del Panel.
        // Sus ausencias sí salen (vienen de absenceMapper, no de esta lista).
        List<Person> people = peopleService.getAll(false).stream().filter(p -> !p.isSuperior()).toList();

        TaskFilter filter = new TaskFilter();
        filter.setOnlyOpen(true);
        filter.setHideOldDone(false);
        List<Task> open = tasksService.getAll(filter);
        Map<Long, List<Task>> doingByPerson = open.stream()
                .filter(t -> t.getStatus() == TaskStatus.DOING && t.getAssigneeId() != null)
                .collect(Collectors.groupingBy(Task::getAssigneeId));

        List<Dashboard.TeamMember> team = people.stream()
                .map(p -> Dashboard.TeamMember.builder()
                        .personId(p.getId())
                        .name(p.getName())
                        .todayStatus(p.getTodayStatus())
                        .availableToday(p.isAvailableToday())
                        .openCount(p.getOpenCount())
                        .weeklyHours(p.getWeeklyHours())
                        .doing(doingByPerson.getOrDefault(p.getId(), List.of()).stream()
                                .map(t -> t.getProjectCode() + "-" + t.getId() + " " + t.getTitle())
                                .toList())
                        .build())
                .toList();

        List<Absence> upcoming = absenceMapper.findBetween(today, today.plusDays(30), null, false);
        calendarService.fillWorkingDays(upcoming);
        int pendingAbsences = (int) absenceMapper.findBetween(today.minusDays(60), today.plusDays(365), null, false)
                .stream().filter(a -> a.getStatus() == AbsenceStatus.REQUESTED).count();

        // Requieren atención: vencidas o que vencen en 7 días, y las bloqueadas (vengan o no con fecha)
        List<Task> due = open.stream()
                .filter(t -> t.getStatus() == TaskStatus.BLOCKED
                        || (t.getDueDate() != null && !t.getDueDate().isAfter(today.plusDays(7))))
                .sorted(Comparator.comparing(Task::getDueDate, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        return Dashboard.builder()
                .activePeople(people.size())
                .availableToday((int) people.stream().filter(Person::isAvailableToday).count())
                .tasksDoing((int) open.stream().filter(t -> t.getStatus() == TaskStatus.DOING).count())
                .tasksOverdue((int) open.stream().filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(today)).count())
                .pendingAbsences(pendingAbsences)
                .pendingOneOnOnes(people.stream().filter(p -> p.getOneOnOne().isPending()).map(Person::getName).toList())
                .team(team)
                .upcomingAbsences(upcoming)
                .dueTasks(due)
                .knowledgeRisks(skillsService.risks())
                .build();
    }
}
