package dev.deskout.atlas.work.applications.mapper;

import dev.deskout.atlas.work.applications.model.AppDocumentation;
import dev.deskout.atlas.work.applications.model.AppEnvironment;
import dev.deskout.atlas.work.applications.model.AppLink;
import dev.deskout.atlas.work.applications.model.Application;
import dev.deskout.atlas.work.applications.model.Integration;
import dev.deskout.atlas.work.applications.model.Technology;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;

@Mapper
public interface ApplicationMapper {

    List<Application> findAll();

    Application findById(@Param("id") Long id);

    AppDocumentation findDocumentation(@Param("id") Long id);

    void updateDocumentation(@Param("id") Long id, @Param("content") String content);

    Long findIdByCode(@Param("code") String code);

    int countExisting(@Param("ids") Collection<Long> ids);

    void insert(Application application);

    void update(Application application);

    void delete(@Param("id") Long id);

    void deleteProjects(@Param("id") Long id);

    void deleteTechnologies(@Param("id") Long id);

    void deleteEnvironments(@Param("id") Long id);

    void deleteLinks(@Param("id") Long id);

    void deleteOutgoing(@Param("id") Long id);

    void insertProjects(@Param("id") Long id, @Param("projectIds") List<Long> projectIds);

    void insertTechnologies(@Param("id") Long id, @Param("items") List<Technology> items);

    void insertEnvironments(@Param("id") Long id, @Param("items") List<AppEnvironment> items);

    void insertLinks(@Param("id") Long id, @Param("items") List<AppLink> items);

    void insertIntegrations(@Param("id") Long id, @Param("items") List<Integration> items);
}
