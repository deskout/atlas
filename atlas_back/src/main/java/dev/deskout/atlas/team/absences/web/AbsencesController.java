package dev.deskout.atlas.team.absences.web;

import dev.deskout.atlas.team.absences.model.Absence;
import dev.deskout.atlas.team.absences.service.AbsencesService;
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
@RequestMapping("/absences")
@AllArgsConstructor
public class AbsencesController {

    private final AbsencesService absencesService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Absence> getBetween(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                    @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                    @RequestParam(required = false) Long personId) {
        return absencesService.getBetween(from, to, personId);
    }

    @GetMapping(value = "/overlapping", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Absence> overlapping(@RequestParam Long personId,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                     @RequestParam(required = false) Long excludeId) {
        return absencesService.overlapping(personId, from, to, excludeId);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Absence> create(@Valid @RequestBody Absence absence) {
        return new ResponseEntity<>(absencesService.create(absence), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Absence update(@PathVariable Long id, @Valid @RequestBody Absence absence) {
        return absencesService.update(id, absence);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        absencesService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
