package dev.deskout.atlas.team.absences.mapper;

import dev.deskout.atlas.team.absences.model.Absence;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Mapper
public interface AbsenceMapper {

    /** Ausencias que se solapan con el rango (de personas activas o no) */
    List<Absence> findBetween(@Param("from") LocalDate from, @Param("to") LocalDate to,
                              @Param("personId") Long personId,
                              @Param("includeRejected") boolean includeRejected);

    /** Vacaciones (no rechazadas) imputadas a alguno de esos años, sean cuales sean sus fechas */
    List<Absence> findVacations(@Param("years") Collection<Integer> years, @Param("personId") Long personId);

    Absence findById(@Param("id") Long id);

    void insert(Absence absence);

    void update(Absence absence);

    void delete(@Param("id") Long id);
}
