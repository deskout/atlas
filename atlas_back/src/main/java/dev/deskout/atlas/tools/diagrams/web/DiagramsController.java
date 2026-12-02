package dev.deskout.atlas.tools.diagrams.web;

import dev.deskout.atlas.tools.diagrams.model.Diagram;
import dev.deskout.atlas.tools.diagrams.service.DiagramsService;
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
@RequestMapping("/diagrams")
@AllArgsConstructor
public class DiagramsController {

    private final DiagramsService diagramsService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Diagram> getAll() {
        return diagramsService.getAll();
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Diagram getById(@PathVariable Long id) {
        return diagramsService.getById(id);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Diagram> create(@Valid @RequestBody Diagram diagram) {
        return new ResponseEntity<>(diagramsService.create(diagram), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Diagram update(@PathVariable Long id, @Valid @RequestBody Diagram diagram) {
        return diagramsService.update(id, diagram);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        diagramsService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
