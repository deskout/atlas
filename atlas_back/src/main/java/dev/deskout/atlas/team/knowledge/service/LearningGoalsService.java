package dev.deskout.atlas.team.knowledge.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.knowledge.mapper.LearningGoalMapper;
import dev.deskout.atlas.team.knowledge.mapper.SkillMapper;
import dev.deskout.atlas.team.knowledge.model.GoalStatus;
import dev.deskout.atlas.team.knowledge.model.LearningGoal;
import dev.deskout.atlas.team.knowledge.model.MentorCandidate;
import dev.deskout.atlas.team.knowledge.model.Skill;
import dev.deskout.atlas.team.knowledge.model.SkillLevel;
import dev.deskout.atlas.team.knowledge.model.TrainingSuggestion;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@AllArgsConstructor
public class LearningGoalsService {

    private final LearningGoalMapper learningGoalMapper;
    private final SkillMapper skillMapper;
    private final PersonMapper personMapper;
    private final SkillsService skillsService;

    /** status: null = todos, "ACTIVE" = interesado o en curso, o un GoalStatus */
    public List<LearningGoal> getAll(String status) {
        if (status != null && !status.equals("ACTIVE")) {
            try {
                GoalStatus.valueOf(status);
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Estado no válido.");
            }
        }
        return learningGoalMapper.findAll(status);
    }

    public LearningGoal getById(Long id) {
        LearningGoal goal = learningGoalMapper.findById(id);
        if (goal == null) {
            throw new NotFoundException("El objetivo de formación no existe.");
        }
        return goal;
    }

    @Transactional
    public LearningGoal create(LearningGoal goal) {
        validate(goal);
        learningGoalMapper.insert(goal);
        boolean raised = goal.getStatus() == GoalStatus.DONE
                && skillsService.raiseLevel(goal.getPersonId(), goal.getSkillId(), goal.getTargetLevel());
        LearningGoal saved = getById(goal.getId());
        saved.setLevelUpdated(raised);
        return saved;
    }

    @Transactional
    public LearningGoal update(Long id, LearningGoal goal) {
        LearningGoal previous = getById(id);
        goal.setId(id);
        validate(goal);
        learningGoalMapper.update(goal);
        // Al completarlo, la matriz refleja el nuevo nivel
        boolean raised = goal.getStatus() == GoalStatus.DONE && previous.getStatus() != GoalStatus.DONE
                && skillsService.raiseLevel(goal.getPersonId(), goal.getSkillId(), goal.getTargetLevel());
        LearningGoal saved = getById(id);
        saved.setLevelUpdated(raised);
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        learningGoalMapper.delete(id);
    }

    /** Quien domina la skill, de más nivel a menos y, a igualdad, el que menos mentorías lleva */
    public List<MentorCandidate> mentors(Long skillId, Long excludePersonId) {
        return skillMapper.findMentors(skillId, SkillsService.EXPERT_LEVEL).stream()
                .filter(m -> excludePersonId == null || !m.getPersonId().equals(excludePersonId))
                .sorted(Comparator.comparing((MentorCandidate m) -> -m.getLevel())
                        .thenComparing(MentorCandidate::getActiveMentorships)
                        .thenComparing(MentorCandidate::getName))
                .toList();
    }

    /** Para cada skill con bus factor <= 1, quién podría aprenderla (primero quien ya tiene base) y con quién */
    public List<TrainingSuggestion> suggestions(int perSkill) {
        List<Person> people = personMapper.findRefs(false);
        Map<String, Integer> levels = new HashMap<>();
        for (SkillLevel l : skillMapper.findLevels()) {
            levels.put(l.getPersonId() + ":" + l.getSkillId(), l.getLevel());
        }
        Set<String> withGoal = new HashSet<>();
        learningGoalMapper.findAll("ACTIVE").forEach(g -> withGoal.add(g.getPersonId() + ":" + g.getSkillId()));

        List<TrainingSuggestion> out = new ArrayList<>();
        for (Skill skill : skillsService.risks()) {
            List<MentorCandidate> mentors = mentors(skill.getId(), null);
            people.stream()
                    .filter(p -> levels.getOrDefault(p.getId() + ":" + skill.getId(), 0) < SkillsService.EXPERT_LEVEL)
                    .filter(p -> !withGoal.contains(p.getId() + ":" + skill.getId()))
                    .sorted(Comparator.comparing((Person p) -> -levels.getOrDefault(p.getId() + ":" + skill.getId(), 0))
                            .thenComparing(Person::getName))
                    .limit(perSkill)
                    .forEach(p -> {
                        MentorCandidate mentor = mentors.stream()
                                .filter(m -> !m.getPersonId().equals(p.getId())).findFirst().orElse(null);
                        out.add(new TrainingSuggestion(skill.getId(), skill.getName(), skill.getExperts(),
                                p.getId(), p.getName(), levels.getOrDefault(p.getId() + ":" + skill.getId(), 0),
                                mentor == null ? null : mentor.getPersonId(),
                                mentor == null ? null : mentor.getName()));
                    });
        }
        return out;
    }

    private void validate(LearningGoal goal) {
        skillsService.getById(goal.getSkillId());
        if (goal.getMentorId() != null && goal.getMentorId().equals(goal.getPersonId())) {
            throw new BadRequestException("El mentor no puede ser la misma persona.");
        }
        goal.setNotes(goal.getNotes() == null ? "" : goal.getNotes().trim());
    }
}
