package dev.deskout.atlas.brain.web;

import dev.deskout.atlas.brain.model.BrainNode;
import dev.deskout.atlas.brain.model.BrainNote;
import dev.deskout.atlas.brain.model.CreateRequest;
import dev.deskout.atlas.brain.model.MoveRequest;
import dev.deskout.atlas.brain.model.SaveNoteRequest;
import dev.deskout.atlas.brain.model.SearchHit;
import dev.deskout.atlas.brain.service.BrainService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** Las rutas de notas y carpetas van como parámetro (?path=Común/Git.md): llevan "/" y espacios */
@RestController
@RequestMapping("/brain")
@AllArgsConstructor
public class BrainController {

    private final BrainService brainService;

    @GetMapping(value = "/tree", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<BrainNode> tree() {
        return brainService.tree();
    }

    @GetMapping(value = "/search", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<SearchHit> search(@RequestParam String q) {
        return brainService.search(q);
    }

    @GetMapping(value = "/note", produces = MediaType.APPLICATION_JSON_VALUE)
    public BrainNote getNote(@RequestParam String path) {
        return brainService.getNote(path);
    }

    @PutMapping(value = "/note", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public BrainNote save(@RequestParam String path, @Valid @RequestBody SaveNoteRequest request) {
        return brainService.save(path, request);
    }

    @DeleteMapping("/note")
    public ResponseEntity<Void> deleteNote(@RequestParam String path) {
        brainService.deleteNote(path);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    @PostMapping(value = "/notes", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<BrainNote> createNote(@Valid @RequestBody CreateRequest request) {
        return new ResponseEntity<>(brainService.createNote(request), HttpStatus.CREATED);
    }

    @PostMapping(value = "/folders", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, String>> createFolder(@Valid @RequestBody CreateRequest request) {
        return new ResponseEntity<>(Map.of("path", brainService.createFolder(request)), HttpStatus.CREATED);
    }

    @DeleteMapping("/folder")
    public ResponseEntity<Void> deleteFolder(@RequestParam String path) {
        brainService.deleteFolder(path);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    /** Renombrar o mover una nota o carpeta */
    @PostMapping(value = "/move", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, String> move(@Valid @RequestBody MoveRequest request) {
        return Map.of("path", brainService.move(request));
    }
}
