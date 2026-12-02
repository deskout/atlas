package dev.deskout.atlas.team.people.mapper;

import dev.deskout.atlas.team.people.model.PersonGroup;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface PersonGroupMapper {

    List<PersonGroup> findAll();

    PersonGroup findById(@Param("id") Long id);

    PersonGroup findByName(@Param("name") String name);

    void insert(PersonGroup group);

    void update(PersonGroup group);

    void delete(@Param("id") Long id);
}
