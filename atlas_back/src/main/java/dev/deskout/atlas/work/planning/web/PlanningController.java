package dev.deskout.atlas.work.planning.web;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.work.planning.model.Plan;
import dev.deskout.atlas.work.planning.service.PlanningService;
import lombok.AllArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/planning")
@AllArgsConstructor
public class PlanningController {

    private final PlanningService planningService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public Plan get(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                    @RequestParam(defaultValue = "6") int weeks) {
        if (weeks < 1 || weeks > 26) {
            throw new BadRequestException("El horizonte va de 1 a 26 semanas.");
        }
        return planningService.build(from, weeks);
    }
}
