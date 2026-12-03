package dev.deskout.atlas.team.knowledge.service;

import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.knowledge.mapper.LearningGoalMapper;
import dev.deskout.atlas.team.knowledge.mapper.SkillMapper;
import dev.deskout.atlas.team.knowledge.model.Skill;
import dev.deskout.atlas.team.knowledge.model.SkillLevel;
import dev.deskout.atlas.team.knowledge.model.SkillMatrix;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

@Service
@AllArgsConstructor
public class SkillsService {

    /** A partir de "Autónomo" cuenta como alguien que domina la skill */
    public static final int EXPERT_LEVEL = 3;

    private final SkillMapper skillMapper;
    private final LearningGoalMapper learningGoalMapper;
    private final PersonMapper personMapper;

    public List<Skill> getAll() {
        List<Skill> skills = skillMapper.findAll();
        Map<Long, List<String>> experts = expertsBySkill();
        skills.forEach(s -> s.setExperts(experts.getOrDefault(s.getId(), List.of())));
        return skills;
    }

    public Skill getById(Long id) {
        Skill skill = skillMapper.findById(id);
        if (skill == null) {
            throw new NotFoundException("La skill no existe.");
        }
        return skill;
    }

    public SkillMatrix matrix() {
        List<SkillMatrix.PersonRef> people = teamRefs().stream()
                .map(p -> new SkillMatrix.PersonRef(p.getId(), p.getName()))
                .toList();
        List<SkillMatrix.GoalRef> goals = learningGoalMapper.findAll("ACTIVE").stream()
                .map(g -> new SkillMatrix.GoalRef(g.getPersonId(), g.getSkillId(), g.getTargetLevel()))
                .toList();
        return new SkillMatrix(getAll(), people, skillMapper.findLevels(), goals);
    }

    /** Skills con 0 o 1 persona que la domina (bus factor) */
    public List<Skill> risks() {
        return getAll().stream().filter(s -> s.getExperts().size() <= 1).toList();
    }

    @Transactional
    public Skill create(Skill skill) {
        normalize(skill);
        skillMapper.insert(skill);
        return getById(skill.getId());
    }

    @Transactional
    public Skill update(Long id, Skill skill) {
        getById(id);
        skill.setId(id);
        normalize(skill);
        skillMapper.update(skill);
        return getById(id);
    }

    /** Guarda el orden manual: las skills en el orden de la lista; las que no vengan, detrás */
    @Transactional
    public void reorder(List<Long> ids) {
        List<Long> ordered = new ArrayList<>(new LinkedHashSet<>(ids));
        skillMapper.findAll().stream().map(Skill::getId).filter(id -> !ordered.contains(id)).forEach(ordered::add);
        for (int i = 0; i < ordered.size(); i++) {
            skillMapper.updatePosition(ordered.get(i), i + 1);
        }
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        skillMapper.delete(id);
    }

    @Transactional
    public void setLevel(SkillLevel level) {
        getById(level.getSkillId());
        if (level.getLevel() == 0) {
            skillMapper.deleteLevel(level.getPersonId(), level.getSkillId());
        } else {
            skillMapper.upsertLevel(level);
        }
    }

    /** Sube el nivel de la persona hasta el objetivo (nunca lo baja). Devuelve si ha cambiado. */
    @Transactional
    public boolean raiseLevel(Long personId, Long skillId, int target) {
        Integer current = skillMapper.findLevel(personId, skillId);
        if (current != null && current >= target) {
            return false;
        }
        SkillLevel level = new SkillLevel();
        level.setPersonId(personId);
        level.setSkillId(skillId);
        level.setLevel(target);
        skillMapper.upsertLevel(level);
        return true;
    }

    Map<Long, List<String>> expertsBySkill() {
        Map<Long, String> names = new HashMap<>();
        teamRefs().forEach(p -> names.put(p.getId(), p.getName()));
        Map<Long, List<String>> experts = new HashMap<>();
        for (SkillLevel l : skillMapper.findLevels()) {
            if (l.getLevel() >= EXPERT_LEVEL && names.containsKey(l.getPersonId())) {
                experts.computeIfAbsent(l.getSkillId(), k -> new ArrayList<>()).add(names.get(l.getPersonId()));
            }
        }
        experts.values().forEach(list -> list.sort(String::compareTo));
        return experts;
    }

    /** Personas activas del equipo: los superiores no salen en Conocimiento */
    List<Person> teamRefs() {
        return personMapper.findRefs(false).stream().filter(p -> !p.isSuperior()).toList();
    }

    private void normalize(Skill skill) {
        skill.setName(skill.getName().trim());
        skill.setCategory(skill.getCategory() == null || skill.getCategory().isBlank() ? null : skill.getCategory().trim());
    }
}
