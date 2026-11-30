package dev.deskout.atlas.workspaces.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class WorkspaceServiceTest {

    @TempDir
    Path dir;

    @Test
    void slugForDatabaseNames() {
        assertEquals("seguros_sanitas", WorkspaceService.slug("Seguros · Sanitas"));
        assertEquals("banca_espana", WorkspaceService.slug("  Banca España! "));
    }

    @Test
    void importedNotesCannotEscapeTheSpaceFolder() {
        assertEquals(dir.resolve("Proyectos/API/Nota.md"), WorkspaceService.safeTarget(dir, "Proyectos/API/Nota.md"));
        assertNull(WorkspaceService.safeTarget(dir, "../fuera.md"));
        assertNull(WorkspaceService.safeTarget(dir, "a/../../fuera.md"));
        assertNull(WorkspaceService.safeTarget(dir, ".obsidian/x.json"));
        assertNull(WorkspaceService.safeTarget(dir, "a\\..\\b.md"));
    }

    @Test
    void urlForKeepsParameters() {
        WorkspaceDatabases dbs = new WorkspaceDatabases(
                "jdbc:postgresql://host.docker.internal:5432/atlas?sslmode=disable", "u", "", new CurrentWorkspace());
        assertEquals("atlas", dbs.mainDb());
        assertEquals("jdbc:postgresql://host.docker.internal:5432/atlas_seguros?sslmode=disable",
                dbs.urlFor("atlas_seguros"));
    }
}
