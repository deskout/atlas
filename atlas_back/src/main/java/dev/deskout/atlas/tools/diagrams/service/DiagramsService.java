package dev.deskout.atlas.tools.diagrams.service;

import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.tools.diagrams.mapper.DiagramMapper;
import dev.deskout.atlas.tools.diagrams.model.Diagram;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@AllArgsConstructor
public class DiagramsService {

    static final String EMPTY = "{\"elements\":[]}";

    private final DiagramMapper diagramMapper;

    public List<Diagram> getAll() {
        return diagramMapper.findAll();
    }

    public Diagram getById(Long id) {
        Diagram diagram = diagramMapper.findById(id);
        if (diagram == null) {
            throw new NotFoundException("El diagrama no existe.");
        }
        return diagram;
    }

    @Transactional
    public Diagram create(Diagram diagram) {
        normalize(diagram);
        diagramMapper.insert(diagram);
        return getById(diagram.getId());
    }

    /**
     * Si no llega contenido, se conserva el que había (renombrar). Si llega updatedAt y no es el
     * actual, no se pisa: lo ha cambiado otra pestaña, o es un guardado tardío de otro espacio.
     */
    @Transactional
    public Diagram update(Long id, Diagram diagram) {
        Diagram current = getById(id);
        if (diagram.getUpdatedAt() != null
                && !diagram.getUpdatedAt().toInstant().equals(current.getUpdatedAt().toInstant())) {
            throw new ConflictException("El diagrama ha cambiado en otro sitio. Recarga para ver la última versión.");
        }
        diagram.setId(id);
        if (diagram.getContent() == null) {
            diagram.setContent(current.getContent());
        }
        normalize(diagram);
        diagramMapper.update(diagram);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        diagramMapper.delete(id);
    }

    private static void normalize(Diagram d) {
        d.setName(d.getName().trim());
        if (d.getContent() == null || d.getContent().isBlank()) {
            d.setContent(EMPTY);
        }
    }
}
