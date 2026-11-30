package dev.deskout.atlas.dashboard.model;

import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.knowledge.model.Skill;
import dev.deskout.atlas.work.tasks.model.Task;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class Dashboard {

    @Getter
    @Builder
    public static class TeamMember {
        private final Long personId;
        private final String name;
        private final String todayStatus;
        private final boolean availableToday;
        private final int openCount;
        private final double weeklyHours;
        /** "API-3 Título" de lo que tiene en curso */
        private final List<String> doing;
    }

    private final int activePeople;
    private final int availableToday;
    private final int tasksDoing;
    private final int tasksOverdue;
    private final int pendingAbsences;
    private final List<String> pendingOneOnOnes;
    private final List<TeamMember> team;
    private final List<Absence> upcomingAbsences;
    private final List<Task> dueTasks;
    private final List<Skill> knowledgeRisks;
}
