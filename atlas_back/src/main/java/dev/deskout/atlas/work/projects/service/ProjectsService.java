package dev.deskout.atlas.work.projects.service;

import dev.deskout.atlas.brain.service.BrainService;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.work.projects.mapper.ProjectMapper;
import dev.deskout.atlas.work.projects.model.Project;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@AllArgsConstructor
public class ProjectsService {

    private final ProjectMapper projectMapper;
    private final BrainService brainService;

    public List<Project> getAll(String status) {
        return projectMapper.findAll(status == null || status.isBlank() ? null : status);
    }

    public Project getById(Long id) {
        Project project = projectMapper.findById(id);
        if (project == null) {
            throw new NotFoundException("El proyecto no existe.");
        }
        return project;
    }

    @Transactional
    public Project create(Project project) {
        normalize(project, null);
        projectMapper.insert(project);
        return getById(project.getId());
    }

    @Transactional
    public Project update(Long id, Project project) {
        String oldCode = getById(id).getCode();
        project.setId(id);
        normalize(project, id);
        projectMapper.update(project);
        // Su carpeta del cerebro (Proyectos/<código>) sigue al código
        brainService.renameProjectFolder(oldCode, project.getCode());
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        // Sus tareas se borran en cascada; las horas imputadas se quedan sin tarea.
        // Sus notas del cerebro se quedan: el conocimiento no se borra sin querer
        projectMapper.delete(id);
    }

    private void normalize(Project p, Long id) {
        p.setCode(p.getCode().trim().toUpperCase(Locale.ROOT));
        p.setName(p.getName().trim());
        p.setDescription(p.getDescription() == null ? "" : p.getDescription().trim());
        Long existing = projectMapper.findIdByCode(p.getCode());
        if (existing != null && !existing.equals(id)) {
            throw new ConflictException("Ya existe un proyecto con el código " + p.getCode() + ".");
        }
        if (p.getStartDate() != null && p.getEndDate() != null && p.getEndDate().isBefore(p.getStartDate())) {
            throw new BadRequestException("La fecha de fin es anterior a la de inicio.");
        }
    }
}
