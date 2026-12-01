package dev.deskout.atlas.team.knowledge.web;

import dev.deskout.atlas.team.knowledge.model.Skill;
import dev.deskout.atlas.team.knowledge.model.SkillLevel;
import dev.deskout.atlas.team.knowledge.model.SkillMatrix;
import dev.deskout.atlas.team.knowledge.service.SkillsService;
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
@RequestMapping("/skills")
@AllArgsConstructor
public class SkillsController {

    private final SkillsService skillsService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Skill> getAll() {
        return skillsService.getAll();
    }

    @GetMapping(value = "/matrix", produces = MediaType.APPLICATION_JSON_VALUE)
    public SkillMatrix matrix() {
        return skillsService.matrix();
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Skill> create(@Valid @RequestBody Skill skill) {
        return new ResponseEntity<>(skillsService.create(skill), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Skill update(@PathVariable Long id, @Valid @RequestBody Skill skill) {
        return skillsService.update(id, skill);
    }

    /** Nuevo orden de las skills (ids en el orden deseado) */
    @PutMapping(value = "/order", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> reorder(@RequestBody List<Long> ids) {
        skillsService.reorder(ids);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        skillsService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    /** Fija el nivel de una persona en una skill (0 = quitarlo) */
    @PutMapping(value = "/levels", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> setLevel(@Valid @RequestBody SkillLevel level) {
        skillsService.setLevel(level);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
