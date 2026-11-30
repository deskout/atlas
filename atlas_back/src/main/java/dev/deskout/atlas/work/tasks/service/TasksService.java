package dev.deskout.atlas.work.tasks.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.work.projects.service.ProjectsService;
import dev.deskout.atlas.work.tasks.mapper.TaskMapper;
import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.model.TaskStatus;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@AllArgsConstructor
public class TasksService {

    private final TaskMapper taskMapper;
    private final ProjectsService projectsService;

    public List<Task> getAll(TaskFilter filter) {
        if (filter.getQ() != null && filter.getQ().isBlank()) {
            filter.setQ(null);
        }
        return taskMapper.findAll(filter);
    }

    public Task getById(Long id) {
        Task task = taskMapper.findById(id);
        if (task == null) {
            throw new NotFoundException("La tarea no existe.");
        }
        return task;
    }

    @Transactional
    public Task create(Task task) {
        validate(task);
        taskMapper.insert(task);
        return getById(task.getId());
    }

    @Transactional
    public Task update(Long id, Task task) {
        getById(id);
        task.setId(id);
        validate(task);
        taskMapper.update(task);
        return getById(id);
    }

    /** Mover en el tablero: al pasar a DONE se guarda cuándo, y al salir de DONE se borra */
    @Transactional
    public Task setStatus(Long id, TaskStatus status) {
        getById(id);
        taskMapper.updateStatus(id, status);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        taskMapper.delete(id);
    }

    private void validate(Task task) {
        projectsService.getById(task.getProjectId());
        task.setTitle(task.getTitle().trim());
        task.setDescription(task.getDescription() == null ? "" : task.getDescription().trim());
        if (task.getEstimateHours() != null && task.getEstimateHours() == 0) {
            task.setEstimateHours(null);
        }
        if (task.getStartDate() != null && task.getDueDate() != null && task.getDueDate().isBefore(task.getStartDate())) {
            throw new BadRequestException("La fecha límite es anterior al inicio previsto.");
        }
    }
}
