package dev.deskout.atlas.backups.model;

import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;
import java.util.List;

@Getter
@Builder
public class BackupStatus {
    /** Versión de pg_dump, o null si no está disponible */
    private final String pgDump;
    private final int everyHours;
    private final int keep;
    private final List<BackupFile> files;
    private final String lastError;
    private final OffsetDateTime lastErrorAt;
    private final boolean running;
}
