package dev.deskout.atlas.work.tasks.web;

import dev.deskout.atlas.work.tasks.model.AssignRequest;
import dev.deskout.atlas.work.tasks.model.ChecklistItem;
import dev.deskout.atlas.work.tasks.model.StatusRequest;
import dev.deskout.atlas.work.tasks.model.Task;
import dev.deskout.atlas.work.tasks.model.TaskFilter;
import dev.deskout.atlas.work.tasks.model.TaskNote;
import dev.deskout.atlas.work.tasks.service.TasksService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/tasks")
@AllArgsConstructor
public class TasksController {

    private final TasksService tasksService;

    /** Filtros por query string: projectId, assigneeId, unassigned, q, hideOldDone, onlyOpen */
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Task> getAll(TaskFilter filter) {
        return tasksService.getAll(filter);
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Task getById(@PathVariable Long id) {
        return tasksService.getById(id);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Task> create(@Valid @RequestBody Task task) {
        return new ResponseEntity<>(tasksService.create(task), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Task update(@PathVariable Long id, @Valid @RequestBody Task task) {
        return tasksService.update(id, task);
    }

    @PatchMapping(value = "/{id}/status", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Task setStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest request) {
        return tasksService.setStatus(id, request.getStatus());
    }

    @PatchMapping(value = "/{id}/assign", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Task assign(@PathVariable Long id, @Valid @RequestBody AssignRequest request) {
        return tasksService.assign(id, request.getAssigneeId(), request.getStatus());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        tasksService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    // ---------- Checklist ----------

    @GetMapping(value = "/{id}/checklist", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<ChecklistItem> getChecklist(@PathVariable Long id) {
        return tasksService.getChecklist(id);
    }

    @PostMapping(value = "/{id}/checklist", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ChecklistItem> addChecklistItem(@PathVariable Long id, @Valid @RequestBody ChecklistItem item) {
        return new ResponseEntity<>(tasksService.addChecklistItem(id, item), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}/checklist/{itemId}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ChecklistItem updateChecklistItem(@PathVariable Long id, @PathVariable Long itemId, @Valid @RequestBody ChecklistItem item) {
        return tasksService.updateChecklistItem(id, itemId, item);
    }

    @DeleteMapping("/{id}/checklist/{itemId}")
    public ResponseEntity<Void> deleteChecklistItem(@PathVariable Long id, @PathVariable Long itemId) {
        tasksService.deleteChecklistItem(id, itemId);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    // ---------- Notas ----------

    @GetMapping(value = "/{id}/notes", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<TaskNote> getNotes(@PathVariable Long id) {
        return tasksService.getNotes(id);
    }

    @PostMapping(value = "/{id}/notes", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<TaskNote> addNote(@PathVariable Long id, @Valid @RequestBody TaskNote note) {
        return new ResponseEntity<>(tasksService.addNote(id, note), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}/notes/{noteId}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public TaskNote updateNote(@PathVariable Long id, @PathVariable Long noteId, @Valid @RequestBody TaskNote note) {
        return tasksService.updateNote(id, noteId, note);
    }

    @DeleteMapping("/{id}/notes/{noteId}")
    public ResponseEntity<Void> deleteNote(@PathVariable Long id, @PathVariable Long noteId) {
        tasksService.deleteNote(id, noteId);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
