package dev.deskout.atlas.work.applications.web;

import dev.deskout.atlas.work.applications.model.AppDocumentation;
import dev.deskout.atlas.work.applications.model.Application;
import dev.deskout.atlas.work.applications.service.ApplicationsService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/applications")
@AllArgsConstructor
public class ApplicationsController {

    private final ApplicationsService applicationsService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Application> getAll() {
        return applicationsService.getAll();
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Application getById(@PathVariable Long id) {
        return applicationsService.getById(id);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Application> create(@Valid @RequestBody Application application) {
        return new ResponseEntity<>(applicationsService.create(application), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Application update(@PathVariable Long id, @Valid @RequestBody Application application) {
        return applicationsService.update(id, application);
    }

    @GetMapping(value = "/{id}/documentation", produces = MediaType.APPLICATION_JSON_VALUE)
    public AppDocumentation getDocumentation(@PathVariable Long id) {
        return applicationsService.getDocumentation(id);
    }

    @PutMapping(value = "/{id}/documentation", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public AppDocumentation saveDocumentation(@PathVariable Long id, @Valid @RequestBody AppDocumentation documentation) {
        return applicationsService.saveDocumentation(id, documentation.getContent());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        applicationsService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
