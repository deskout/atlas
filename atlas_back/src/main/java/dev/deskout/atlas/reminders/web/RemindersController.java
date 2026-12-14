package dev.deskout.atlas.reminders.web;

import dev.deskout.atlas.reminders.model.Reminder;
import dev.deskout.atlas.reminders.service.RemindersService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

/** Las horas van sin zona (yyyy-MM-ddTHH:mm:ss), en la hora local de quien usa Atlas */
@RestController
@RequestMapping("/reminders")
@AllArgsConstructor
public class RemindersController {

    private final RemindersService remindersService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Reminder> getAll(@RequestParam(defaultValue = "false") boolean includeDone) {
        return remindersService.getAll(includeDone);
    }

    /** Los que hay que avisar ya; los marca como avisados (lo llama quien enseña las notificaciones) */
    @PostMapping(value = "/notify", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Reminder> notifyDue(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime now) {
        return remindersService.notifyDue(now);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Reminder> create(@Valid @RequestBody Reminder reminder) {
        return new ResponseEntity<>(remindersService.create(reminder), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Reminder update(@PathVariable Long id, @Valid @RequestBody Reminder reminder) {
        return remindersService.update(id, reminder);
    }

    @PostMapping(value = "/{id}/done", produces = MediaType.APPLICATION_JSON_VALUE)
    public Reminder done(@PathVariable Long id,
                         @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime now) {
        return remindersService.done(id, now);
    }

    @PostMapping(value = "/{id}/snooze", produces = MediaType.APPLICATION_JSON_VALUE)
    public Reminder snooze(@PathVariable Long id,
                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime until) {
        return remindersService.snooze(id, until);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        remindersService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
