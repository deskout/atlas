package dev.deskout.atlas.dashboard.web;

import dev.deskout.atlas.dashboard.model.Dashboard;
import dev.deskout.atlas.dashboard.service.DashboardService;
import lombok.AllArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/dashboard")
@AllArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public Dashboard get() {
        return dashboardService.build();
    }
}
