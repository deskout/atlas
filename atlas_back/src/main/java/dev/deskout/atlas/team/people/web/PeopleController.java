package dev.deskout.atlas.team.people.web;

import dev.deskout.atlas.team.people.model.Person;
import dev.deskout.atlas.team.people.service.PeopleService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/people")
@AllArgsConstructor
public class PeopleController {

    private final PeopleService peopleService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Person> getAll(@RequestParam(defaultValue = "false") boolean includeInactive,
                               @RequestParam(required = false) Long groupId,
                               @RequestParam(defaultValue = "false") boolean common) {
        // Sin groupId: las personas del equipo. common = grupo Común (de todos los espacios)
        return peopleService.getAll(includeInactive, groupId, common);
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Person getById(@PathVariable Long id) {
        return peopleService.getById(id);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Person> create(@Valid @RequestBody Person person) {
        return new ResponseEntity<>(peopleService.create(person), HttpStatus.CREATED);
    }

    @GetMapping(value = "/common/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Person getCommon(@PathVariable Long id) {
        return peopleService.getCommon(id);
    }

    /** Persona del espacio; si el cuerpo trae common = true, pasa a la parte común */
    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Person update(@PathVariable Long id, @Valid @RequestBody Person person) {
        return peopleService.update(id, false, person);
    }

    /** Persona de un grupo Común; si el cuerpo trae common = false, pasa al espacio abierto */
    @PutMapping(value = "/common/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Person updateCommon(@PathVariable Long id, @Valid @RequestBody Person person) {
        return peopleService.update(id, true, person);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        peopleService.delete(id, false);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    @DeleteMapping("/common/{id}")
    public ResponseEntity<Void> deleteCommon(@PathVariable Long id) {
        peopleService.delete(id, true);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
