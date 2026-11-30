package dev.deskout.atlas.backups.service;

import dev.deskout.atlas.backups.model.BackupFile;
import dev.deskout.atlas.backups.model.BackupStatus;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.workspaces.model.Workspace;
import dev.deskout.atlas.workspaces.service.CurrentWorkspace;
import dev.deskout.atlas.workspaces.service.WorkspaceRegistry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;

/**
 * Backups con pg_dump en formato custom (restaurable con pg_restore) de la BD de cada espacio de
 * trabajo (la principal guarda además los festivos y la lista de espacios). Se comprueba cada
 * hora (y un minuto después de arrancar) si toca alguno; se conservan los últimos "keep" de cada BD.
 */
@Slf4j
@Service
public class BackupService {

    private static final String PREFIX = "atlas_";
    private static final String SUFFIX = ".dump";

    private final Path directory;
    private final int everyHours;
    private final int keep;
    private final String pgDump;
    private final String jdbcUrl;
    private final String username;
    private final String password;
    private final WorkspaceRegistry registry;
    private final CurrentWorkspace current;

    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile String lastError;
    private volatile OffsetDateTime lastErrorAt;

    public BackupService(@Value("${app.backups.path}") String directory,
                         @Value("${app.backups.every-hours}") int everyHours,
                         @Value("${app.backups.keep}") int keep,
                         @Value("${app.backups.pg-dump}") String pgDump,
                         @Value("${spring.datasource.url}") String jdbcUrl,
                         @Value("${spring.datasource.username}") String username,
                         @Value("${spring.datasource.password:}") String password,
                         WorkspaceRegistry registry,
                         CurrentWorkspace current) {
        this.directory = Path.of(directory).toAbsolutePath();
        this.everyHours = everyHours;
        this.keep = keep;
        this.pgDump = pgDump;
        this.jdbcUrl = jdbcUrl;
        this.username = username;
        this.password = password;
        this.registry = registry;
        this.current = current;
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT1H")
    public void scheduled() {
        if (everyHours <= 0) {
            return;
        }
        for (Workspace w : registry.findAll()) {
            if (!isDue(w.getDbName()) || !running.compareAndSet(false, true)) {
                continue;
            }
            try {
                dump(w.getDbName());
            } catch (Exception e) {
                log.warn("Backup automático de «{}» fallido: {}", w.getName(), e.getMessage());
            } finally {
                running.set(false);
            }
        }
    }

    public BackupStatus status() {
        return BackupStatus.builder()
                .pgDump(pgDumpVersion())
                .everyHours(everyHours)
                .keep(keep)
                .files(list())
                .lastError(lastError)
                .lastErrorAt(lastErrorAt)
                .running(running.get())
                .build();
    }

    /** Backup de todos los espacios ahora. Devuelve el del espacio abierto. */
    public BackupFile run() {
        if (!running.compareAndSet(false, true)) {
            throw new ConflictException("Ya hay un backup en marcha.");
        }
        try {
            BackupFile result = null;
            for (Workspace w : registry.findAll()) {
                BackupFile file = dump(w.getDbName());
                if (w.getDbName().equals(current.dbName())) {
                    result = file;
                }
            }
            return result;
        } finally {
            running.set(false);
        }
    }

    private BackupFile dump(String database) {
        Path target = null;
        try {
            URI uri = URI.create(jdbcUrl.substring("jdbc:".length()));
            Files.createDirectories(directory);
            target = directory.resolve(PREFIX + database + "_"
                    + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + SUFFIX);
            ProcessBuilder pb = new ProcessBuilder(pgDump, "-Fc", "--no-owner",
                    "-h", uri.getHost(), "-p", String.valueOf(uri.getPort() > 0 ? uri.getPort() : 5432),
                    "-U", username, "-d", database, "-f", target.toString());
            if (password != null && !password.isEmpty()) {
                pb.environment().put("PGPASSWORD", password);
            }
            pb.redirectErrorStream(true);
            Process process = pb.start();
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            if (!process.waitFor(10, TimeUnit.MINUTES) || process.exitValue() != 0) {
                throw new IllegalStateException(output.isEmpty() ? "pg_dump ha fallado." : output);
            }
            prune(database);
            lastError = null;
            lastErrorAt = null;
            log.info("Backup guardado: {}", target);
            return toFile(target);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw fail(target, "El backup se ha interrumpido.");
        } catch (IOException e) {
            throw fail(target, e.getMessage().contains("Cannot run program")
                    ? "No se encuentra pg_dump en el servidor." : e.getMessage());
        } catch (IllegalStateException e) {
            throw fail(target, e.getMessage());
        }
    }

    private ConflictException fail(Path target, String message) {
        if (target != null) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException ignored) {
                // nada que hacer
            }
        }
        lastError = message;
        lastErrorAt = OffsetDateTime.now();
        return new ConflictException("No se ha podido hacer el backup: " + message);
    }

    boolean isDue(String database) {
        List<BackupFile> files = list().stream().filter(f -> database.equals(databaseOf(f.getName()))).toList();
        if (files.isEmpty()) {
            return true;
        }
        return Duration.between(files.get(0).getCreatedAt(), OffsetDateTime.now()).toHours() >= everyHours;
    }

    /** Los más recientes primero */
    public List<BackupFile> list() {
        if (!Files.isDirectory(directory)) {
            return List.of();
        }
        try (Stream<Path> paths = Files.list(directory)) {
            return paths.filter(p -> p.getFileName().toString().startsWith(PREFIX)
                            && p.getFileName().toString().endsWith(SUFFIX))
                    .map(this::toFile)
                    .sorted(Comparator.comparing(BackupFile::getCreatedAt).reversed())
                    .toList();
        } catch (IOException e) {
            return List.of();
        }
    }

    /** "atlas_atlas_seguros_20261130_120000.dump" → "atlas_seguros" */
    static String databaseOf(String fileName) {
        String withoutSuffix = fileName.substring(PREFIX.length(), fileName.length() - SUFFIX.length());
        return withoutSuffix.length() > 16 ? withoutSuffix.substring(0, withoutSuffix.length() - 16) : "";
    }

    private void prune(String database) throws IOException {
        List<BackupFile> files = list().stream().filter(f -> database.equals(databaseOf(f.getName()))).toList();
        for (BackupFile f : files.subList(Math.min(keep, files.size()), files.size())) {
            Files.deleteIfExists(directory.resolve(f.getName()));
        }
    }

    private BackupFile toFile(Path path) {
        try {
            FileTime time = Files.getLastModifiedTime(path);
            return new BackupFile(path.getFileName().toString(), Files.size(path),
                    OffsetDateTime.ofInstant(time.toInstant(), ZoneId.systemDefault()));
        } catch (IOException e) {
            return new BackupFile(path.getFileName().toString(), 0, OffsetDateTime.now());
        }
    }

    private String pgDumpVersion() {
        try {
            Process p = new ProcessBuilder(pgDump, "--version").redirectErrorStream(true).start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return p.waitFor(5, TimeUnit.SECONDS) && p.exitValue() == 0 ? out : null;
        } catch (IOException e) {
            return null;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
    }
}
