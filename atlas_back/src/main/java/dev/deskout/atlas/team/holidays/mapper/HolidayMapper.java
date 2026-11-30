package dev.deskout.atlas.team.holidays.mapper;

import dev.deskout.atlas.team.holidays.model.Holiday;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

/** Sin @Mapper: va a la BD principal (los festivos son de todos los espacios), ver DatabaseConfig */
public interface HolidayMapper {

    List<Holiday> findBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    Holiday findById(@Param("id") Long id);

    void insert(Holiday holiday);

    void update(Holiday holiday);

    void delete(@Param("id") Long id);
}
