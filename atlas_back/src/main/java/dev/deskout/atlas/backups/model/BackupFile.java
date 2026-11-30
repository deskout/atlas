package dev.deskout.atlas.backups.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.OffsetDateTime;

@Getter
@AllArgsConstructor
public class BackupFile {
    private final String name;
    private final long size;
    private final OffsetDateTime createdAt;
}
