package dev.deskout.atlas.backups.web;

import dev.deskout.atlas.backups.model.BackupFile;
import dev.deskout.atlas.backups.model.BackupStatus;
import dev.deskout.atlas.backups.service.BackupService;
import lombok.AllArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/backups")
@AllArgsConstructor
public class BackupsController {

    private final BackupService backupService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public BackupStatus status() {
        return backupService.status();
    }

    /** Hace un backup ahora */
    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public BackupFile run() {
        return backupService.run();
    }
}
