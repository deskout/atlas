package dev.deskout.atlas.team.oneonones.service;

import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.oneonones.mapper.OneOnOneMapper;
import dev.deskout.atlas.team.oneonones.model.OneOnOne;
import dev.deskout.atlas.team.oneonones.model.PersonOneOnOnes;
import dev.deskout.atlas.team.people.service.PeopleService;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

@Service
@AllArgsConstructor
public class OneOnOnesService {

    private final OneOnOneMapper oneOnOneMapper;
    private final PeopleService peopleService;

    /**
     * Personas activas con su estado (ni los responsables ni quien tiene la frecuencia a 0 llevan 1:1);
     * primero las que más retraso llevan
     */
    public List<PersonOneOnOnes> status() {
        return peopleService.getAll(false).stream()
                .filter(p -> !p.isSuperior() && !Integer.valueOf(0).equals(p.getOneOnOneDays()))
                .map(p -> new PersonOneOnOnes(p.getId(), p.getName(), p.getOneOnOneDays(), p.getOneOnOne()))
                .sorted(Comparator.comparing((PersonOneOnOnes s) -> -s.getStatus().getDaysOverdue())
                        .thenComparing(PersonOneOnOnes::getName))
                .toList();
    }

    public List<OneOnOne> getByPerson(Long personId) {
        return oneOnOneMapper.findByPerson(personId);
    }

    public OneOnOne getPrevious(Long personId, LocalDate before, Long excludeId) {
        return oneOnOneMapper.findPrevious(personId, before, excludeId);
    }

    public OneOnOne getById(Long id) {
        OneOnOne oneOnOne = oneOnOneMapper.findById(id);
        if (oneOnOne == null) {
            throw new NotFoundException("El 1:1 no existe.");
        }
        return oneOnOne;
    }

    @Transactional
    public OneOnOne create(OneOnOne oneOnOne) {
        peopleService.getById(oneOnOne.getPersonId());
        normalize(oneOnOne);
        oneOnOneMapper.insert(oneOnOne);
        return getById(oneOnOne.getId());
    }

    @Transactional
    public OneOnOne update(Long id, OneOnOne oneOnOne) {
        getById(id);
        oneOnOne.setId(id);
        normalize(oneOnOne);
        oneOnOneMapper.update(oneOnOne);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        oneOnOneMapper.delete(id);
    }

    private void normalize(OneOnOne o) {
        o.setTopics(trim(o.getTopics()));
        o.setAgreements(trim(o.getAgreements()));
        o.setQuality(trim(o.getQuality()));
        o.setEfficiency(trim(o.getEfficiency()));
        o.setDeadlines(trim(o.getDeadlines()));
        o.setImprovements(trim(o.getImprovements()));
        o.setStrengths(trim(o.getStrengths()));
        o.setPrivateNotes(trim(o.getPrivateNotes()));
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }
}
