package dev.deskout.atlas.work.tasks.mapper;

import dev.deskout.atlas.work.tasks.model.ChecklistItem;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ChecklistMapper {

    List<ChecklistItem> findByTask(@Param("taskId") Long taskId);

    ChecklistItem findById(@Param("id") Long id);

    void insert(ChecklistItem item);

    void update(ChecklistItem item);

    void delete(@Param("id") Long id);
}
