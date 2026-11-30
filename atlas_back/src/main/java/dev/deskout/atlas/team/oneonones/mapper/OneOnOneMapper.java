package dev.deskout.atlas.team.oneonones.mapper;

import dev.deskout.atlas.team.oneonones.model.OneOnOne;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface OneOnOneMapper {

    List<OneOnOne> findByPerson(@Param("personId") Long personId);

    /** El 1:1 anterior a una fecha (para repasar sus acuerdos) */
    OneOnOne findPrevious(@Param("personId") Long personId, @Param("before") LocalDate before,
                          @Param("excludeId") Long excludeId);

    OneOnOne findById(@Param("id") Long id);

    void insert(OneOnOne oneOnOne);

    void update(OneOnOne oneOnOne);

    void delete(@Param("id") Long id);
}
