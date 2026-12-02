package dev.deskout.atlas.tools.diagrams.mapper;

import dev.deskout.atlas.tools.diagrams.model.Diagram;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface DiagramMapper {

    /** Sin contenido, los últimos modificados primero */
    List<Diagram> findAll();

    Diagram findById(@Param("id") Long id);

    void insert(Diagram diagram);

    void update(Diagram diagram);

    void delete(@Param("id") Long id);
}
