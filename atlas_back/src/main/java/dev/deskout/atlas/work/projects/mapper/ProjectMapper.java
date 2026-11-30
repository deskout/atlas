package dev.deskout.atlas.work.projects.mapper;

import dev.deskout.atlas.work.projects.model.Project;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ProjectMapper {

    List<Project> findAll(@Param("status") String status);

    Project findById(@Param("id") Long id);

    Long findIdByCode(@Param("code") String code);

    void insert(Project project);

    void update(Project project);

    void delete(@Param("id") Long id);
}
