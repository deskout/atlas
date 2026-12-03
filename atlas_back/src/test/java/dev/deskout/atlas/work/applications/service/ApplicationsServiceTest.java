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

    private static AppEnvironment env(Environment e, String host) {
        AppEnvironment a = new AppEnvironment();
        a.setEnv(e);
        a.setHost(host);
        return a;
    }

    @Test
    void ordersEnvironmentsAndDropsEmptyOnes() {
        AppEnvironment deployedOnly = env(Environment.INT, null);
        deployedOnly.setLastDeploy(LocalDate.of(2026, 12, 1));

        List<AppEnvironment> result = ApplicationsService.normalizeEnvironments(List.of(
                env(Environment.PRO, " srv-pro "),
                env(Environment.DEV, "   "),
                deployedOnly,
                env(Environment.PRE, "srv-pre")), false);

        assertEquals(List.of(Environment.INT, Environment.PRE, Environment.PRO),
                result.stream().map(AppEnvironment::getEnv).toList());
        assertEquals("srv-pro", result.get(2).getHost());
        assertEquals("", result.get(0).getHost());
    }

    @Test
    void cloudDropsServer() {
        AppEnvironment pro = env(Environment.PRO, "srv-pro");
        pro.setIp("10.0.0.1");
        pro.setPort("8080");
        pro.setDeployPath("/opt/app");
        pro.setLogsPath("https://kibana/…");

        AppEnvironment result = ApplicationsService.normalizeEnvironments(List.of(pro), true).get(0);

        assertEquals("", result.getHost());
        assertEquals("", result.getIp());
        assertEquals("", result.getPort());
        assertEquals("/opt/app", result.getDeployPath());
        assertEquals("https://kibana/…", result.getLogsPath());
    }

    @Test
    void rejectsRepeatedEnvironments() {
        assertThrows(BadRequestException.class, () -> ApplicationsService.normalizeEnvironments(List.of(
                env(Environment.PRO, "a"), env(Environment.PRO, "b")), false));
    }
}
