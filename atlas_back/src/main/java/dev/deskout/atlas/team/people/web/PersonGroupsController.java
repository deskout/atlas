package dev.deskout.atlas.team.people.web;

import dev.deskout.atlas.team.people.model.PersonGroup;
import dev.deskout.atlas.team.people.service.PersonGroupsService;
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
@RequestMapping("/people-groups")
@AllArgsConstructor
public class PersonGroupsController {

    private final PersonGroupsService groupsService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<PersonGroup> getAll() {
        return groupsService.getAll();
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<PersonGroup> create(@Valid @RequestBody PersonGroup group) {
        return new ResponseEntity<>(groupsService.create(group), HttpStatus.CREATED);
    }

    /** Grupo del espacio; si el cuerpo trae common = true, pasa a la parte común con sus personas */
    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public PersonGroup update(@PathVariable Long id, @Valid @RequestBody PersonGroup group) {
        return groupsService.update(id, false, group);
    }

    /** Grupo Común; si el cuerpo trae common = false, pasa al espacio abierto con sus personas */
    @PutMapping(value = "/common/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public PersonGroup updateCommon(@PathVariable Long id, @Valid @RequestBody PersonGroup group) {
        return groupsService.update(id, true, group);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        groupsService.delete(id, false);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    @DeleteMapping("/common/{id}")
    public ResponseEntity<Void> deleteCommon(@PathVariable Long id) {
        groupsService.delete(id, true);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
