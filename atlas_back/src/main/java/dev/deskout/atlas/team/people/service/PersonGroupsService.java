package dev.deskout.atlas.team.people.service;

import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.people.mapper.CommonPeopleMapper;
import dev.deskout.atlas.team.people.mapper.PersonGroupMapper;
import dev.deskout.atlas.team.people.mapper.PersonMapper;
import dev.deskout.atlas.team.people.model.Person;
import dev.deskout.atlas.team.people.model.PersonGroup;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Grupos de personas fuera del equipo. El Equipo no es un grupo: son las personas sin grupo.
 * Los grupos normales viven en la BD del espacio abierto; los Comunes, en la principal (todos los
 * espacios). Marcar o desmarcar Común mueve el grupo con todas sus personas de una BD a la otra.
 */
@Service
public class PersonGroupsService {

    private final PersonGroupMapper groupMapper;
    private final PersonMapper personMapper;
    private final CommonPeopleMapper commonMapper;
    /** Operaciones en la BD principal; se lanzan las últimas para que, si fallan, se deshaga lo del espacio */
    private final TransactionTemplate sharedTx;

    public PersonGroupsService(PersonGroupMapper groupMapper,
                               PersonMapper personMapper,
                               CommonPeopleMapper commonMapper,
                               @Qualifier("sharedTransactionManager") PlatformTransactionManager sharedTransactionManager) {
        this.groupMapper = groupMapper;
        this.personMapper = personMapper;
        this.commonMapper = commonMapper;
        this.sharedTx = new TransactionTemplate(sharedTransactionManager);
    }

    /** Primero los Comunes, luego los del espacio; cada uno por nombre */
    public List<PersonGroup> getAll() {
        List<PersonGroup> all = new ArrayList<>(commonMapper.findGroups());
        all.addAll(groupMapper.findAll());
        return all;
    }

    public PersonGroup getById(Long id, boolean common) {
        PersonGroup group = common ? commonMapper.findGroupById(id) : groupMapper.findById(id);
        if (group == null) {
            throw new NotFoundException("El grupo no existe.");
        }
        return group;
    }

    @Transactional
    public PersonGroup create(PersonGroup group) {
        group.setName(group.getName().trim());
        checkName(group.getName(), null, false);
        if (group.isCommon()) {
            sharedTx.executeWithoutResult(s -> commonMapper.insertGroup(group));
        } else {
            groupMapper.insert(group);
        }
        return getById(group.getId(), group.isCommon());
    }

    /** sourceCommon: dónde está ahora; group.common: dónde debe quedar (si cambia, se mueve con sus personas) */
    @Transactional
    public PersonGroup update(Long id, boolean sourceCommon, PersonGroup group) {
        getById(id, sourceCommon);
        String name = group.getName().trim();
        boolean toCommon = group.isCommon();
        checkName(name, id, sourceCommon);
        group.setName(name);

        if (toCommon == sourceCommon) {
            group.setId(id);
            if (sourceCommon) {
                sharedTx.executeWithoutResult(s -> commonMapper.updateGroup(group));
            } else {
                groupMapper.update(group);
            }
            return getById(id, sourceCommon);
        }

        if (sourceCommon) {
            // Común → espacio: se crean aquí el grupo y sus personas, y se borran de la parte común (lo último)
            List<Person> people = commonMapper.findPeople(id, true);
            checkFileNumbers(people, false);
            List<Long> sourceIds = people.stream().map(Person::getId).toList();
            PersonGroup local = new PersonGroup();
            local.setName(name);
            groupMapper.insert(local);
            for (Person p : people) {
                p.setId(null);
                p.setGroupId(local.getId());
                p.setCommon(false);
                p.setSuperior(false);
                personMapper.insert(p);
            }
            sharedTx.executeWithoutResult(s -> {
                sourceIds.forEach(commonMapper::deletePerson);
                commonMapper.deleteGroup(id);
            });
            return getById(local.getId(), false);
        }

        // Espacio → común: se borran aquí (con lo que tuvieran asociado) y se crean en la parte común (lo último)
        List<Person> people = personMapper.findAll(true, id);
        checkFileNumbers(people, true);
        people.forEach(p -> personMapper.delete(p.getId()));
        groupMapper.delete(id);
        PersonGroup shared = new PersonGroup();
        shared.setName(name);
        sharedTx.executeWithoutResult(s -> {
            commonMapper.insertGroup(shared);
            for (Person p : people) {
                p.setId(null);
                p.setGroupId(shared.getId());
                p.setCommon(true);
                commonMapper.insertPerson(p);
            }
        });
        return getById(shared.getId(), true);
    }

    @Transactional
    public void delete(Long id, boolean common) {
        PersonGroup group = getById(id, common);
        if (group.getPeopleCount() != null && group.getPeopleCount() > 0) {
            throw new ConflictException("El grupo tiene personas: muévelas o bórralas antes de borrar el grupo.");
        }
        if (common) {
            sharedTx.executeWithoutResult(s -> commonMapper.deleteGroup(id));
        } else {
            groupMapper.delete(id);
        }
    }

    /** Ningún otro grupo (común o del espacio abierto) con el mismo nombre */
    private void checkName(String name, Long selfId, boolean selfCommon) {
        PersonGroup common = commonMapper.findGroupByName(name);
        PersonGroup local = groupMapper.findByName(name);
        boolean clashCommon = common != null && !(selfCommon && common.getId().equals(selfId));
        boolean clashLocal = local != null && !(!selfCommon && local.getId().equals(selfId));
        if (clashCommon || clashLocal) {
            throw new ConflictException("Ya hay un grupo " + (clashCommon ? "Común " : "") + "llamado «" + name + "».");
        }
    }

    /** Al mover un grupo, sus expedientes no pueden chocar con los que ya hay en el destino */
    private void checkFileNumbers(List<Person> people, boolean toCommon) {
        Set<String> clashes = new HashSet<>();
        for (Person p : people) {
            String fn = p.getFileNumber();
            if (fn != null && (toCommon ? commonMapper.existsFileNumber(fn, null) : personMapper.existsFileNumber(fn, null))) {
                clashes.add(p.getName() + " (" + fn + ")");
            }
        }
        if (!clashes.isEmpty()) {
            throw new ConflictException("No se puede mover: " + (toCommon ? "en la parte común" : "en este espacio")
                    + " ya hay alguien con el expediente de " + String.join(", ", clashes) + ".");
        }
    }
}
