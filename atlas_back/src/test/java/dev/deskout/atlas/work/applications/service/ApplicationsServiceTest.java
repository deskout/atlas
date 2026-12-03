package dev.deskout.atlas.work.applications.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.work.applications.model.AppEnvironment;
import dev.deskout.atlas.work.applications.model.Environment;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ApplicationsServiceTest {

    private static AppEnvironment env(Environment e, String deployPath) {
        AppEnvironment a = new AppEnvironment();
        a.setEnv(e);
        a.setDeployPath(deployPath);
        return a;
    }

    @Test
    void ordersEnvironmentsAndDropsEmptyOnes() {
        AppEnvironment deployedOnly = env(Environment.INT, null);
        deployedOnly.setLastDeploy(LocalDate.of(2026, 12, 1));

        List<AppEnvironment> result = ApplicationsService.normalizeEnvironments(List.of(
                env(Environment.PRO, " /opt/pro "),
                env(Environment.DEV, "   "),
                deployedOnly,
                env(Environment.PRE, "/opt/pre")));

        assertEquals(List.of(Environment.INT, Environment.PRE, Environment.PRO),
                result.stream().map(AppEnvironment::getEnv).toList());
        assertEquals("/opt/pro", result.get(2).getDeployPath());
        assertEquals("", result.get(0).getDeployPath());
    }

    @Test
    void rejectsRepeatedEnvironments() {
        assertThrows(BadRequestException.class, () -> ApplicationsService.normalizeEnvironments(List.of(
                env(Environment.PRO, "a"), env(Environment.PRO, "b"))));
    }
}
