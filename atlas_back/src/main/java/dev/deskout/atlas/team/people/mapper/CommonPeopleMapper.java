package dev.deskout.atlas.team.people.mapper;

import dev.deskout.atlas.team.people.model.Person;
import dev.deskout.atlas.team.people.model.PersonGroup;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * Sin @Mapper: va a la BD principal (los grupos Comunes son de todos los espacios), ver DatabaseConfig.
 * Las personas salen con common = true y la jornada, vacaciones y 1:1 por defecto
 * (no se guardan: solo sirven si alguien pasa de un grupo Común al Equipo).
 */
public interface CommonPeopleMapper {

    // ---------- Grupos ----------

    List<PersonGroup> findGroups();

    PersonGroup findGroupById(@Param("id") Long id);

    PersonGroup findGroupByName(@Param("name") String name);

    void insertGroup(PersonGroup group);

    void updateGroup(PersonGroup group);

    void deleteGroup(@Param("id") Long id);

    // ---------- Personas ----------

    List<Person> findPeople(@Param("groupId") Long groupId, @Param("includeInactive") boolean includeInactive);

    Person findPersonById(@Param("id") Long id);

    boolean existsFileNumber(@Param("fileNumber") String fileNumber, @Param("excludeId") Long excludeId);

    void insertPerson(Person person);

    void updatePerson(Person person);

    void deletePerson(@Param("id") Long id);
}
