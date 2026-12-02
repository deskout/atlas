package dev.deskout.atlas.team.people.mapper;

import dev.deskout.atlas.team.people.model.Person;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface PersonMapper {

    /** Personas de un grupo; groupId null = las del equipo */
    List<Person> findAll(@Param("includeInactive") boolean includeInactive, @Param("groupId") Long groupId);

    Person findById(@Param("id") Long id);

    /** Datos básicos de las personas del equipo (para calendario, planificación y desplegables) */
    List<Person> findRefs(@Param("includeInactive") boolean includeInactive);

    /** ¿Hay otra persona (distinta de excludeId) con ese expediente? */
    boolean existsFileNumber(@Param("fileNumber") String fileNumber, @Param("excludeId") Long excludeId);

    void insert(Person person);

    void update(Person person);

    void delete(@Param("id") Long id);
}
