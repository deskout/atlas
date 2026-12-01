package dev.deskout.atlas.work.tasks.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.team.people.service.PeopleService;
import dev.deskout.atlas.work.projects.service.ProjectsService;
import dev.deskout.atlas.work.tasks.mapper.ChecklistMapper;
import dev.deskout.atlas.work.tasks.mapper.TaskMapper;
import dev.deskout.atlas.work.tasks.mapper.TaskNoteMapper;
import dev.deskout.atlas.work.tasks.model.ChecklistItem;
import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.model.TaskNote;
import dev.deskout.atlas.work.tasks.model.TaskStatus;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

@Service
@AllArgsConstructor
public class TasksService {

    private final TaskMapper taskMapper;
    private final ChecklistMapper checklistMapper;
    private final TaskNoteMapper noteMapper;
    private final ProjectsService projectsService;
    private final PeopleService peopleService;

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

    /** Asignar desde el Panel: la persona tiene que existir; el estado es opcional */
    @Transactional
    public Task assign(Long id, Long assigneeId, TaskStatus status) {
        getById(id);
        peopleService.getById(assigneeId);
        taskMapper.updateAssignee(id, assigneeId, status);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        taskMapper.delete(id);
    }

    // ---------- Checklist ----------

    public List<ChecklistItem> getChecklist(Long taskId) {
        getById(taskId);
        return checklistMapper.findByTask(taskId);
    }

    @Transactional
    public ChecklistItem addChecklistItem(Long taskId, ChecklistItem item) {
        getById(taskId);
        item.setTaskId(taskId);
        item.setText(item.getText().trim());
        checklistMapper.insert(item);
        return checklistMapper.findById(item.getId());
    }

    @Transactional
    public ChecklistItem updateChecklistItem(Long taskId, Long itemId, ChecklistItem item) {
        getChecklistItem(taskId, itemId);
        item.setId(itemId);
        item.setText(item.getText().trim());
        checklistMapper.update(item);
        return checklistMapper.findById(itemId);
    }

    @Transactional
    public void deleteChecklistItem(Long taskId, Long itemId) {
        getChecklistItem(taskId, itemId);
        checklistMapper.delete(itemId);
    }

    private ChecklistItem getChecklistItem(Long taskId, Long itemId) {
        ChecklistItem item = checklistMapper.findById(itemId);
        if (item == null || !Objects.equals(item.getTaskId(), taskId)) {
            throw new NotFoundException("Ese punto de la checklist no existe.");
        }
        return item;
    }

    // ---------- Notas ----------

    public List<TaskNote> getNotes(Long taskId) {
        getById(taskId);
        return noteMapper.findByTask(taskId);
    }

    @Transactional
    public TaskNote addNote(Long taskId, TaskNote note) {
        getById(taskId);
        note.setTaskId(taskId);
        note.setBody(note.getBody().trim());
        noteMapper.insert(note);
        return noteMapper.findById(note.getId());
    }

    @Transactional
    public TaskNote updateNote(Long taskId, Long noteId, TaskNote note) {
        getNote(taskId, noteId);
        note.setId(noteId);
        note.setBody(note.getBody().trim());
        noteMapper.update(note);
        return noteMapper.findById(noteId);
    }

    @Transactional
    public void deleteNote(Long taskId, Long noteId) {
        getNote(taskId, noteId);
        noteMapper.delete(noteId);
    }

    private TaskNote getNote(Long taskId, Long noteId) {
        TaskNote note = noteMapper.findById(noteId);
        if (note == null || !Objects.equals(note.getTaskId(), taskId)) {
            throw new NotFoundException("Esa nota no existe.");
        }
        return note;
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
