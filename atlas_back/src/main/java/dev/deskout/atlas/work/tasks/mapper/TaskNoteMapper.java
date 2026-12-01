package dev.deskout.atlas.work.tasks.mapper;

import dev.deskout.atlas.work.tasks.model.TaskNote;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface TaskNoteMapper {

    List<TaskNote> findByTask(@Param("taskId") Long taskId);

    TaskNote findById(@Param("id") Long id);

    void insert(TaskNote note);

    void update(TaskNote note);

    void delete(@Param("id") Long id);
}
