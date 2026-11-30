package dev.deskout.atlas.team.oneonones.web;

import dev.deskout.atlas.team.oneonones.model.OneOnOne;
import dev.deskout.atlas.team.oneonones.model.PersonOneOnOnes;
import dev.deskout.atlas.team.oneonones.service.OneOnOnesService;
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

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/one-on-ones")
@AllArgsConstructor
public class OneOnOnesController {

    private final OneOnOnesService oneOnOnesService;

    @GetMapping(value = "/status", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<PersonOneOnOnes> status() {
        return oneOnOnesService.status();
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<OneOnOne> getByPerson(@RequestParam Long personId) {
        return oneOnOnesService.getByPerson(personId);
    }

    /** 204 si no hay ninguno anterior */
    @GetMapping(value = "/previous", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<OneOnOne> previous(@RequestParam Long personId,
                                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate before,
                                             @RequestParam(required = false) Long excludeId) {
        OneOnOne previous = oneOnOnesService.getPrevious(personId, before, excludeId);
        return previous == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(previous);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<OneOnOne> create(@Valid @RequestBody OneOnOne oneOnOne) {
        return new ResponseEntity<>(oneOnOnesService.create(oneOnOne), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public OneOnOne update(@PathVariable Long id, @Valid @RequestBody OneOnOne oneOnOne) {
        return oneOnOnesService.update(id, oneOnOne);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        oneOnOnesService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
