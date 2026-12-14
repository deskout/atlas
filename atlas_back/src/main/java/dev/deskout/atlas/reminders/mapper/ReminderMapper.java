package dev.deskout.atlas.reminders.mapper;

import dev.deskout.atlas.reminders.model.Reminder;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface ReminderMapper {

    List<Reminder> findAll(@Param("includeDone") boolean includeDone);

    Reminder findById(@Param("id") Long id);

    /** Marca como avisados los que ya tocan y no se habían avisado, y devuelve sus ids */
    List<Long> markDue(@Param("now") LocalDateTime now);

    List<Reminder> findByIds(@Param("ids") List<Long> ids);

    void insert(Reminder reminder);

    void update(Reminder reminder);

    /** Otra vez a esa hora y pendiente de avisar */
    void reschedule(@Param("id") Long id, @Param("remindAt") LocalDateTime remindAt);

    void markDone(@Param("id") Long id);

    void delete(@Param("id") Long id);
}
