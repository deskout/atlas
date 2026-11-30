package dev.deskout.atlas.team.people.mapper;

import dev.deskout.atlas.team.people.model.Person;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface PersonMapper {

    List<Person> findAll(@Param("includeInactive") boolean includeInactive);

    Person findById(@Param("id") Long id);

    /** Datos básicos de todas las personas (para calendario, planificación y desplegables) */
    List<Person> findRefs(@Param("includeInactive") boolean includeInactive);

    void insert(Person person);

    void update(Person person);

    void delete(@Param("id") Long id);
}
