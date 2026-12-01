package dev.deskout.atlas.work.tasks.mapper;

import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.model.TaskStatus;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface TaskMapper {

    List<Task> findAll(@Param("f") TaskFilter filter);

    Task findById(@Param("id") Long id);

    void insert(Task task);

    void update(Task task);

    void updateStatus(@Param("id") Long id, @Param("status") TaskStatus status);

    /** Cambia la persona y, si status no es null, el estado */
    void updateAssignee(@Param("id") Long id, @Param("assigneeId") Long assigneeId, @Param("status") TaskStatus status);

    void delete(@Param("id") Long id);
}
