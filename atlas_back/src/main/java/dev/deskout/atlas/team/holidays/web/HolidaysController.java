package dev.deskout.atlas.team.holidays.web;

import dev.deskout.atlas.team.holidays.model.Holiday;
import dev.deskout.atlas.team.holidays.service.HolidaysService;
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
import java.util.Map;

@RestController
@RequestMapping("/holidays")
@AllArgsConstructor
public class HolidaysController {

    private final HolidaysService holidaysService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Holiday> getYear(@RequestParam int year) {
        return holidaysService.getYear(year);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Holiday> create(@Valid @RequestBody Holiday holiday) {
        return new ResponseEntity<>(holidaysService.create(holiday), HttpStatus.CREATED);
    }

    /** Carga los festivos nacionales del año (los que falten) */
    @PostMapping(value = "/national", produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Integer> loadNational(@RequestParam int year) {
        return Map.of("added", holidaysService.loadNational(year));
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Holiday update(@PathVariable Long id, @Valid @RequestBody Holiday holiday) {
        return holidaysService.update(id, holiday);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        holidaysService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
