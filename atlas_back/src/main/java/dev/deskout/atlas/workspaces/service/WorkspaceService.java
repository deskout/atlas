package dev.deskout.atlas.workspaces.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.deskout.atlas.brain.service.BrainService;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.workspaces.model.Workspace;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Espacios de trabajo: crear (vacío, con la estructura), abrir, renombrar, borrar, y
 * exportar/importar uno a un .zip con su BD (pg_dump) y sus notas.
 *
 * <pre>
 * espacio.zip
 *   workspace.json        nombre y versión del formato
 *   data.dump             pg_dump -Fc de la BD del espacio
 *   cerebro/…             las notas de su carpeta (no las de Común, que son de todos)
 * </pre>
 */
@Slf4j
@Service
public class WorkspaceService {

    public static final String FORMAT = "atlas-workspace";
    private static final String MANIFEST = "workspace.json";
    private static final String DUMP = "data.dump";
    private static final String BRAIN_PREFIX = "cerebro/";

    private final WorkspaceRegistry registry;
    private final WorkspaceDatabases databases;
    private final CurrentWorkspace current;
    private final BrainService brain;
    private final String pgDump;
    private final String pgRestore;
    private final ObjectMapper json = new ObjectMapper();

    public WorkspaceService(WorkspaceRegistry registry, WorkspaceDatabases databases, CurrentWorkspace current,
                            BrainService brain, @Value("${app.backups.pg-dump}") String pgDump) {
        this.registry = registry;
        this.databases = databases;
        this.current = current;
        this.brain = brain;
        this.pgDump = pgDump;
        // pg_restore está junto a pg_dump
        this.pgRestore = pgDump.replaceFirst("pg_dump$", "pg_restore");
    }

    public List<Workspace> getAll() {
        return registry.findAll();
    }

    public Workspace getCurrent() {
        return current.get();
    }

    public Workspace getById(long id) {
        Workspace w = registry.findById(id);
        if (w == null) {
            throw new NotFoundException("El espacio no existe.");
        }
        return w;
    }

    // ---------- Crear, abrir, renombrar, borrar ----------

    /** Un espacio vacío: BD nueva con todas las tablas y su carpeta del cerebro */
    public synchronized Workspace create(String rawName) {
        String name = cleanName(rawName, null);
        String db = uniqueDbName(name);
        databases.createDatabase(db);
        try {
            databases.migrate(db, WorkspaceDatabases.WORKSPACE_CHANGELOG);
            Files.createDirectories(brain.spaceDir(name));
            return registry.insert(name, db, name, false);
        } catch (RuntimeException | IOException e) {
            databases.dropDatabase(db);
            throw e instanceof RuntimeException re ? re : new UncheckedIOException((IOException) e);
        }
    }

    public synchronized Workspace open(long id) {
        Workspace w = getById(id);
        if (!databases.databaseExists(w.getDbName())) {
            throw new ConflictException("La BD de este espacio (" + w.getDbName() + ") no existe.");
        }
        registry.markCurrent(id);
        Workspace opened = registry.findById(id);
        current.set(opened);
        log.info("Espacio abierto: «{}»", opened.getName());
        return opened;
    }

    public synchronized Workspace rename(long id, String rawName) {
        Workspace w = getById(id);
        String name = cleanName(rawName, id);
        if (!name.equals(w.getName())) {
            brain.renameSpace(w.getBrainFolder(), name);
            registry.rename(id, name, name);
        }
        Workspace updated = registry.findById(id);
        if (updated.isCurrent()) {
            current.set(updated);
        }
        return updated;
    }

    public synchronized void delete(long id) {
        Workspace w = getById(id);
        if (w.isCurrent()) {
            throw new ConflictException("No se puede borrar el espacio abierto. Abre otro antes.");
        }
        if (w.isMain()) {
            throw new ConflictException("«" + w.getName() + "» es el espacio principal: su BD guarda también "
                    + "los festivos y la lista de espacios, así que no se puede borrar.");
        }
        databases.dropDatabase(w.getDbName());
        brain.trashSpace(w.getBrainFolder());
        registry.delete(id);
    }

    // ---------- Exportar ----------

    public String exportFileName(long id) {
        String slug = slug(getById(id).getName());
        return "atlas-" + (slug.isEmpty() ? "espacio" : slug) + "-"
                + OffsetDateTime.now().toLocalDate() + ".zip";
    }

    public void export(long id, OutputStream out) throws IOException {
        Workspace w = getById(id);
        try (ZipOutputStream zip = new ZipOutputStream(out, StandardCharsets.UTF_8)) {
            Map<String, Object> manifest = new LinkedHashMap<>();
            manifest.put("format", FORMAT);
            manifest.put("version", 1);
            manifest.put("name", w.getName());
            manifest.put("exportedAt", OffsetDateTime.now().toString());
            zip.putNextEntry(new ZipEntry(MANIFEST));
            zip.write(json.writerWithDefaultPrettyPrinter().writeValueAsBytes(manifest));
            zip.closeEntry();

            zip.putNextEntry(new ZipEntry(DUMP));
            Process dump = start(pgDump, "-Fc", "--no-owner", "--no-privileges", "-d", w.getDbName());
            ByteArrayOutputStream errors = drain(dump.getErrorStream());
            dump.getInputStream().transferTo(zip);
            finish(dump, errors, "pg_dump");
            zip.closeEntry();

            Path dir = brain.spaceDir(w.getBrainFolder());
            if (Files.isDirectory(dir)) {
                List<Path> files;
                try (Stream<Path> walk = Files.walk(dir)) {
                    files = walk.filter(Files::isRegularFile)
                            .filter(p -> noHiddenSegment(dir.relativize(p)))
                            .sorted(Comparator.naturalOrder()).toList();
                }
                for (Path file : files) {
                    zip.putNextEntry(new ZipEntry(BRAIN_PREFIX + toZipPath(dir.relativize(file))));
                    Files.copy(file, zip);
                    zip.closeEntry();
                }
            }
        }
    }

    // ---------- Importar ----------

    /**
     * Crea un espacio nuevo a partir de un .zip exportado. Se lee en streaming: el volcado va
     * directamente a pg_restore, sin ficheros temporales.
     */
    public synchronized Workspace importZip(InputStream in, String requestedName) throws IOException {
        ZipInputStream zip = new ZipInputStream(in, StandardCharsets.UTF_8);
        ZipEntry entry = zip.getNextEntry();
        if (entry == null || !MANIFEST.equals(entry.getName())) {
            throw new BadRequestException("No es una exportación de Atlas (falta " + MANIFEST + ").");
        }
        JsonNode manifest = json.readTree(zip.readAllBytes());
        if (!FORMAT.equals(manifest.path("format").asText())) {
            throw new BadRequestException("No es una exportación de un espacio de Atlas.");
        }
        String base = requestedName != null && !requestedName.isBlank()
                ? requestedName : manifest.path("name").asText("Importado");
        String name = freeName(base);
        String db = uniqueDbName(name);
        Path dir = brain.spaceDir(name);

        databases.createDatabase(db);
        boolean restored = false;
        try {
            Files.createDirectories(dir);
            while ((entry = zip.getNextEntry()) != null) {
                if (entry.isDirectory()) {
                    continue;
                }
                if (DUMP.equals(entry.getName())) {
                    Process restore = start(pgRestore, "--no-owner", "--no-privileges", "--exit-on-error",
                            "-d", db);
                    ByteArrayOutputStream errors = drain(restore.getErrorStream());
                    try (OutputStream stdin = restore.getOutputStream()) {
                        zip.transferTo(stdin);
                    }
                    finish(restore, errors, "pg_restore");
                    restored = true;
                } else if (entry.getName().startsWith(BRAIN_PREFIX)) {
                    Path target = safeTarget(dir, entry.getName().substring(BRAIN_PREFIX.length()));
                    if (target != null) {
                        Files.createDirectories(target.getParent());
                        Files.copy(zip, target);
                    }
                }
            }
            if (!restored) {
                throw new BadRequestException("La exportación no trae los datos (" + DUMP + ").");
            }
            // Por si se exportó con una versión anterior de Atlas
            databases.migrate(db, WorkspaceDatabases.WORKSPACE_CHANGELOG);
            return registry.insert(name, db, name, false);
        } catch (RuntimeException | IOException e) {
            databases.dropDatabase(db);
            brain.trashSpace(name);
            throw e;
        }
    }

    // ---------- Procesos ----------

    private Process start(String... command) throws IOException {
        List<String> args = new ArrayList<>(List.of(command));
        args.addAll(1, List.of("-h", databases.host(), "-p", String.valueOf(databases.port()),
                "-U", databases.username()));
        ProcessBuilder pb = new ProcessBuilder(args);
        if (databases.password() != null && !databases.password().isEmpty()) {
            pb.environment().put("PGPASSWORD", databases.password());
        }
        try {
            return pb.start();
        } catch (IOException e) {
            throw new ConflictException("No se encuentra " + command[0] + " en el servidor.");
        }
    }

    /** Lee stderr en otro hilo para que el proceso no se bloquee si escribe mucho */
    private static ByteArrayOutputStream drain(InputStream stream) {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        Thread t = new Thread(() -> {
            try {
                stream.transferTo(buffer);
            } catch (IOException ignored) {
                // el proceso ha terminado
            }
        }, "pg-stderr");
        t.setDaemon(true);
        t.start();
        return buffer;
    }

    private static void finish(Process process, ByteArrayOutputStream errors, String tool) throws IOException {
        try {
            if (!process.waitFor(30, TimeUnit.MINUTES)) {
                process.destroyForcibly();
                throw new ConflictException(tool + " ha tardado demasiado.");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            process.destroyForcibly();
            throw new IOException(tool + " se ha interrumpido.");
        }
        if (process.exitValue() != 0) {
            String message = errors.toString(StandardCharsets.UTF_8).trim();
            throw new ConflictException(tool + " ha fallado" + (message.isEmpty() ? "." : ": " + message));
        }
    }

    // ---------- Nombres ----------

    private String cleanName(String raw, Long exceptId) {
        String name = BrainService.cleanName(raw);
        if (name.length() > 60) {
            throw new BadRequestException("El nombre no puede pasar de 60 caracteres.");
        }
        if (name.equalsIgnoreCase(BrainService.COMMON)) {
            throw new BadRequestException("«" + BrainService.COMMON + "» está reservado para las notas compartidas.");
        }
        if (registry.nameTaken(name, exceptId)) {
            throw new ConflictException("Ya hay un espacio que se llama «" + name + "».");
        }
        return name;
    }

    /** Al importar no se pregunta: si el nombre está cogido, "Banca (2)", "Banca (3)"… */
    private String freeName(String base) {
        String clean = BrainService.cleanName(base.length() > 54 ? base.substring(0, 54) : base);
        String name = clean;
        for (int i = 2; registry.nameTaken(name, null) || name.equalsIgnoreCase(BrainService.COMMON)
                || Files.exists(brain.spaceDir(name)); i++) {
            name = clean + " (" + i + ")";
        }
        return name;
    }

    private String uniqueDbName(String name) {
        String prefix = databases.mainDb() + "_";
        String slug = slug(name);
        if (slug.isEmpty()) {
            slug = "espacio";
        }
        slug = slug.substring(0, Math.min(slug.length(), 60 - prefix.length()));
        String db = prefix + slug;
        for (int i = 2; registry.dbTaken(db) || databases.databaseExists(db); i++) {
            db = prefix + slug + "_" + i;
        }
        return db;
    }

    static String slug(String name) {
        return Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
    }

    private static boolean noHiddenSegment(Path relative) {
        for (Path segment : relative) {
            if (segment.toString().startsWith(".")) {
                return false;
            }
        }
        return true;
    }

    private static String toZipPath(Path relative) {
        List<String> parts = new ArrayList<>();
        relative.forEach(p -> parts.add(p.toString()));
        return String.join("/", parts);
    }

    /** Ruta de una nota del zip dentro de la carpeta del espacio; null si es sospechosa */
    static Path safeTarget(Path dir, String relative) {
        if (relative.isBlank() || relative.contains("\\")) {
            return null;
        }
        Path target = dir;
        for (String segment : relative.split("/")) {
            if (segment.isBlank() || segment.startsWith(".")) {
                return null;
            }
            target = target.resolve(segment);
        }
        target = target.normalize();
        return target.startsWith(dir) && !target.equals(dir) ? target : null;
    }
}
