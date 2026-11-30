package dev.deskout.atlas.team.knowledge.web;

import dev.deskout.atlas.team.knowledge.model.LearningGoal;
import dev.deskout.atlas.team.knowledge.model.MentorCandidate;
import dev.deskout.atlas.team.knowledge.model.TrainingSuggestion;
import dev.deskout.atlas.team.knowledge.service.LearningGoalsService;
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
@RequestMapping("/learning-goals")
@AllArgsConstructor
public class LearningGoalsController {

    private final LearningGoalsService learningGoalsService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<LearningGoal> getAll(@RequestParam(required = false) String status) {
        return learningGoalsService.getAll(status);
    }

    @GetMapping(value = "/suggestions", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<TrainingSuggestion> suggestions() {
        return learningGoalsService.suggestions(2);
    }

    @GetMapping(value = "/mentors", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<MentorCandidate> mentors(@RequestParam Long skillId,
                                         @RequestParam(required = false) Long excludePersonId) {
        return learningGoalsService.mentors(skillId, excludePersonId);
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<LearningGoal> create(@Valid @RequestBody LearningGoal goal) {
        return new ResponseEntity<>(learningGoalsService.create(goal), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public LearningGoal update(@PathVariable Long id, @Valid @RequestBody LearningGoal goal) {
        return learningGoalsService.update(id, goal);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        learningGoalsService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
