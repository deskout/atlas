package dev.deskout.atlas.brain.service;

import dev.deskout.atlas.brain.model.BrainNode;
import dev.deskout.atlas.brain.model.BrainNote;
import dev.deskout.atlas.brain.model.CreateRequest;
import dev.deskout.atlas.brain.model.MoveRequest;
import dev.deskout.atlas.brain.model.SaveNoteRequest;
import dev.deskout.atlas.brain.model.SearchHit;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import lombok.extern.slf4j.Slf4j;
import dev.deskout.atlas.workspaces.service.CurrentWorkspace;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.Collator;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * El cerebro: notas en Markdown guardadas como ficheros normales en una carpeta (un vault de
 * Obsidian). No hay nada en la BD, así que la carpeta se puede abrir con Obsidian, copiar o
 * mover tal cual.
 *
 * <pre>
 * cerebro/
 *   Común/                  conocimiento general, de todos los espacios
 *   Banca/                  la carpeta de cada espacio de trabajo
 *     Proyectos/API/        uno por proyecto, con el código del proyecto
 *   .trash/                 lo borrado (la misma papelera que usa Obsidian)
 * </pre>
 *
 * Hacia la API las rutas no llevan el espacio: "Común/…" es la carpeta compartida y todo lo
 * demás ("Proyectos/API/Nota.md") es relativo a la carpeta del espacio abierto.
 *
 * Lo que empieza por "." (.obsidian, .trash…) no se enseña ni se puede tocar desde la API.
 */
@Slf4j
@Service
public class BrainService {

    public static final String COMMON = "Común";
    public static final String PROJECTS = "Proyectos";
    private static final String TRASH = ".trash";
    private static final String EXT = ".md";
    private static final int MAX_NAME = 120;
    private static final int MAX_HITS = 50;
    private static final int SNIPPET = 70;

    /** Prohibidos en nombres de fichero (Mac/Windows) o que rompen los [[enlaces]] de Obsidian */
    private static final Pattern INVALID_NAME = Pattern.compile("[\\\\/:*?\"<>|#^\\[\\]\\p{Cntrl}]");
    /** Basura del sistema que no impide borrar una carpeta "vacía" */
    private static final Set<String> JUNK = Set.of(".DS_Store", "Thumbs.db", "desktop.ini");

    /** La raíz del vault (lo que se abre en Obsidian) */
    private final Path vault;
    /** Carpeta del espacio abierto dentro del vault */
    private final Supplier<String> spaceFolder;
    private final Collator collator = Collator.getInstance(Locale.forLanguageTag("es"));

    @Autowired
    public BrainService(@Value("${app.brain.path}") String path, CurrentWorkspace current) {
        this(path, current::brainFolder);
    }

    public BrainService(String path, Supplier<String> spaceFolder) {
        this.vault = Path.of(path).toAbsolutePath().normalize();
        this.spaceFolder = spaceFolder;
        collator.setStrength(Collator.SECONDARY);
    }

    private Path common() {
        return vault.resolve(COMMON);
    }

    private Path space() {
        return vault.resolve(spaceFolder.get());
    }

    // ---------- Lectura ----------

    public List<BrainNode> tree() {
        ensureBaseFolders();
        List<BrainNode> nodes = new ArrayList<>();
        nodes.add(new BrainNode(BrainNode.Type.FOLDER, COMMON, COMMON, null, children(common())));
        // Una carpeta "Común" dentro del espacio quedaría tapada por la compartida: no se enseña
        children(space()).stream().filter(n -> !n.getPath().equalsIgnoreCase(COMMON)).forEach(nodes::add);
        return nodes;
    }

    public BrainNote getNote(String path) {
        Path file = existingNote(path);
        try {
            String content = Files.readString(file, StandardCharsets.UTF_8);
            long version = Files.getLastModifiedTime(file).toMillis();
            return new BrainNote(noteName(file), rel(file), content, version, toDate(version));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public List<SearchHit> search(String query) {
        String q = fold(query == null ? "" : query.trim());
        if (q.length() < 2) {
            return List.of();
        }
        ensureBaseFolders();
        List<SearchHit> folders = new ArrayList<>();
        List<SearchHit> byName = new ArrayList<>();
        List<SearchHit> byContent = new ArrayList<>();
        Path space = space();
        try (Stream<Path> paths = Stream.concat(Files.walk(common()), Files.walk(space))) {
            for (Path path : paths.filter(p -> !p.equals(space) && !p.startsWith(space.resolve(COMMON))).toList()) {
                if (Files.isDirectory(path)) {
                    String name = nfc(path.getFileName().toString());
                    if (isVisibleFolder(path) && fold(name).contains(q)) {
                        folders.add(new SearchHit(BrainNode.Type.FOLDER, name, rel(path), ""));
                    }
                    continue;
                }
                if (!isVisibleNote(path)) {
                    continue;
                }
                String name = noteName(path);
                String content = Files.readString(path, StandardCharsets.UTF_8);
                int at = fold(content).indexOf(q);
                if (fold(name).contains(q)) {
                    byName.add(new SearchHit(BrainNode.Type.NOTE, name, rel(path),
                            at >= 0 ? snippet(content, at, q.length()) : ""));
                } else if (at >= 0) {
                    byContent.add(new SearchHit(BrainNode.Type.NOTE, name, rel(path), snippet(content, at, q.length())));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        // Primero carpetas, luego notas por nombre y al final las que lo llevan dentro
        folders.sort(Comparator.comparing(SearchHit::getName, collator));
        byName.sort(Comparator.comparing(SearchHit::getName, collator));
        byContent.sort(Comparator.comparing(SearchHit::getName, collator));
        folders.addAll(byName);
        folders.addAll(byContent);
        return folders.subList(0, Math.min(MAX_HITS, folders.size()));
    }

    // ---------- Escritura ----------

    public BrainNote save(String path, SaveNoteRequest request) {
        Path file = existingNote(path);
        try {
            if (Files.getLastModifiedTime(file).toMillis() != request.getVersion()) {
                throw new ConflictException("La nota ha cambiado fuera de Atlas (¿desde Obsidian?). "
                        + "Recárgala para no pisar esos cambios.");
            }
            write(file, request.getContent());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return getNote(rel(file));
    }

    public BrainNote createNote(CreateRequest request) {
        Path folder = folder(request.getFolder(), true);
        Path file = folder.resolve(cleanName(request.getName()) + EXT);
        if (Files.exists(file)) {
            throw new ConflictException("Ya hay una nota que se llama así en esa carpeta.");
        }
        try {
            write(file, "");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return getNote(rel(file));
    }

    public String createFolder(CreateRequest request) {
        Path folder = folder(request.getFolder(), true).resolve(cleanName(request.getName()));
        rejectCommonShadow(folder);
        if (Files.exists(folder)) {
            throw new ConflictException("Ya hay una carpeta que se llama así.");
        }
        try {
            Files.createDirectories(folder);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return rel(folder);
    }

    /** Renombra y/o mueve una nota o carpeta. Devuelve la ruta nueva. */
    public String move(MoveRequest request) {
        Path source = resolve(request.getPath());
        if (!Files.exists(source)) {
            throw new NotFoundException("No existe: " + request.getPath());
        }
        boolean note = Files.isRegularFile(source);
        if (!note) {
            protectBaseFolder(source, "mover ni renombrar");
        } else if (!isVisibleNote(source)) {
            throw new BadRequestException("Solo se pueden mover notas Markdown.");
        }
        Path folder = folder(request.getFolder(), true);
        Path target = folder.resolve(cleanName(request.getName()) + (note ? EXT : ""));
        if (!note) {
            rejectCommonShadow(target);
        }
        if (target.equals(source)) {
            return rel(source);
        }
        if (!note && target.startsWith(source)) {
            throw new BadRequestException("No se puede mover una carpeta dentro de sí misma.");
        }
        try {
            // En el Mac "Idea" e "idea" son el mismo fichero: renombrar solo mayúsculas es válido
            if (Files.exists(target) && !Files.isSameFile(source, target)) {
                throw new ConflictException(note
                        ? "Ya hay una nota que se llama así en esa carpeta."
                        : "Ya hay una carpeta que se llama así.");
            }
            Files.move(source, target);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return rel(target);
    }

    /** La nota va a la papelera del vault (.trash), como hace Obsidian */
    public void deleteNote(String path) {
        Path file = existingNote(path);
        try {
            Path trash = vault.resolve(TRASH);
            Files.createDirectories(trash);
            Path target = trash.resolve(file.getFileName());
            if (Files.exists(target)) {
                String stamp = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
                target = trash.resolve(noteName(file) + " " + stamp + EXT);
            }
            Files.move(file, target);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Solo carpetas vacías: lo que haya dentro se borra nota a nota */
    public void deleteFolder(String path) {
        Path folder = folder(path, false);
        protectBaseFolder(folder, "borrar");
        try {
            List<Path> content;
            try (Stream<Path> list = Files.list(folder)) {
                content = list.toList();
            }
            if (content.stream().anyMatch(p -> !JUNK.contains(p.getFileName().toString()))) {
                throw new ConflictException("La carpeta no está vacía.");
            }
            for (Path junk : content) {
                Files.delete(junk);
            }
            Files.delete(folder);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Si cambia el código de un proyecto, su carpeta cambia de nombre con él */
    public void renameProjectFolder(String oldCode, String newCode) {
        if (oldCode == null || oldCode.equals(newCode)) {
            return;
        }
        Path from = space().resolve(PROJECTS).resolve(oldCode);
        Path to = space().resolve(PROJECTS).resolve(newCode);
        try {
            if (Files.isDirectory(from) && (!Files.exists(to) || Files.isSameFile(from, to))) {
                Files.move(from, to);
            }
        } catch (IOException e) {
            log.warn("No se ha podido renombrar la carpeta del proyecto {} a {}: {}", oldCode, newCode, e.getMessage());
        }
    }

    // ---------- Espacios de trabajo ----------

    public Path vault() {
        return vault;
    }

    /** Carpeta de un espacio dentro del vault (no tiene por qué existir) */
    public Path spaceDir(String folder) {
        Path dir = vault.resolve(cleanName(folder)).normalize();
        if (!dir.getParent().equals(vault) || nfc(folder).equalsIgnoreCase(COMMON)) {
            throw new BadRequestException("Nombre de carpeta no válido: " + folder);
        }
        return dir;
    }

    /**
     * Al pasar a espacios: lo que había en la raíz del vault (salvo Común y lo oculto) era del
     * único espacio que existía, así que se mueve a su carpeta.
     */
    public void adoptRoot(String folder) {
        Path target = spaceDir(folder);
        try {
            Files.createDirectories(target);
            if (!Files.isDirectory(vault)) {
                return;
            }
            List<Path> entries;
            try (Stream<Path> list = Files.list(vault)) {
                entries = list.filter(p -> !hidden(p) && !p.equals(target)
                        && !nfc(p.getFileName().toString()).equalsIgnoreCase(COMMON)).toList();
            }
            for (Path entry : entries) {
                Path dest = target.resolve(entry.getFileName());
                if (Files.exists(dest)) {
                    log.warn("No se mueve {} al espacio {}: ya existe", entry, folder);
                    continue;
                }
                Files.move(entry, dest);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public void renameSpace(String from, String to) {
        Path source = spaceDir(from);
        Path target = spaceDir(to);
        try {
            if (!Files.exists(source) || source.equals(target)) {
                Files.createDirectories(target);
                return;
            }
            if (Files.exists(target) && !Files.isSameFile(source, target)) {
                throw new ConflictException("Ya hay una carpeta «" + to + "» en el cerebro.");
            }
            Files.move(source, target);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Las notas de un espacio borrado van a la papelera del vault, no se pierden */
    public void trashSpace(String folder) {
        Path source = spaceDir(folder);
        if (!Files.exists(source)) {
            return;
        }
        try {
            Path trash = vault.resolve(TRASH);
            Files.createDirectories(trash);
            String stamp = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
            Files.move(source, trash.resolve(nfc(folder) + " " + stamp));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // ---------- Ficheros ----------

    private List<BrainNode> children(Path dir) {
        List<BrainNode> folders = new ArrayList<>();
        List<BrainNode> notes = new ArrayList<>();
        try (Stream<Path> list = Files.list(dir)) {
            for (Path p : list.toList()) {
                if (hidden(p)) {
                    continue;
                }
                if (Files.isDirectory(p)) {
                    folders.add(new BrainNode(BrainNode.Type.FOLDER, nfc(p.getFileName().toString()), rel(p),
                            null, children(p)));
                } else if (isVisibleNote(p)) {
                    notes.add(new BrainNode(BrainNode.Type.NOTE, noteName(p), rel(p),
                            toDate(Files.getLastModifiedTime(p).toMillis()), null));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        folders.sort(Comparator.comparing(BrainNode::getName, collator));
        notes.sort(Comparator.comparing(BrainNode::getName, collator));
        folders.addAll(notes);
        return folders;
    }

    /** Escribe en un temporal oculto y lo cambia de sitio: nunca queda una nota a medio escribir */
    private void write(Path file, String content) throws IOException {
        Files.createDirectories(file.getParent());
        Path tmp = file.resolveSibling("." + file.getFileName() + ".tmp");
        Files.writeString(tmp, content, StandardCharsets.UTF_8);
        try {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private void ensureBaseFolders() {
        try {
            Files.createDirectories(common());
            Files.createDirectories(space().resolve(PROJECTS));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // ---------- Rutas ----------

    /**
     * Ruta relativa de la API → ruta real: "Común/…" en la carpeta compartida y el resto en la del
     * espacio. Rechaza "..", segmentos ocultos y enlaces simbólicos que apunten fuera.
     */
    Path resolve(String relative) {
        String value = relative == null ? "" : relative.replace('\\', '/').strip();
        String[] segments = value.isEmpty() ? new String[0] : value.split("/");
        boolean common = segments.length > 0 && nfc(segments[0]).equalsIgnoreCase(COMMON);
        Path base = common ? common() : space();
        Path path = base;
        for (int i = common ? 1 : 0; i < segments.length; i++) {
            String segment = segments[i];
            if (segment.isBlank() || segment.equals("..") || segment.startsWith(".")) {
                throw new BadRequestException("Ruta no válida: " + relative);
            }
            path = path.resolve(segment);
        }
        path = path.normalize();
        if (!path.startsWith(base)) {
            throw new BadRequestException("Ruta no válida: " + relative);
        }
        try {
            if (Files.exists(path) && Files.exists(vault) && !path.toRealPath().startsWith(vault.toRealPath())) {
                throw new BadRequestException("Ruta no válida: " + relative);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return path;
    }

    private Path existingNote(String path) {
        Path file = resolve(path);
        if (!isVisibleNote(file)) {
            throw new NotFoundException("La nota no existe.");
        }
        return file;
    }

    private Path folder(String path, boolean create) {
        Path folder = resolve(path);
        if (Files.isDirectory(folder)) {
            return folder;
        }
        if (!create || Files.exists(folder)) {
            throw new NotFoundException("La carpeta no existe.");
        }
        try {
            return Files.createDirectories(folder);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void rejectCommonShadow(Path folder) {
        if (folder.getParent().equals(space()) && nfc(folder.getFileName().toString()).equalsIgnoreCase(COMMON)) {
            throw new BadRequestException("«" + COMMON + "» está reservado para las notas compartidas.");
        }
    }

    private void protectBaseFolder(Path folder, String action) {
        if (folder.equals(space()) || folder.equals(common()) || folder.equals(space().resolve(PROJECTS))) {
            throw new BadRequestException("La carpeta " + nfc(folder.getFileName().toString()) + " no se puede " + action + ".");
        }
    }

    private boolean isVisibleNote(Path p) {
        if (!Files.isRegularFile(p) || !p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(EXT)) {
            return false;
        }
        for (Path segment : vault.relativize(p)) {
            if (segment.toString().startsWith(".")) {
                return false;
            }
        }
        return true;
    }

    private boolean isVisibleFolder(Path p) {
        for (Path segment : vault.relativize(p)) {
            if (segment.toString().startsWith(".")) {
                return false;
            }
        }
        return true;
    }

    private static boolean hidden(Path p) {
        return p.getFileName().toString().startsWith(".");
    }

    private String rel(Path p) {
        List<String> parts = new ArrayList<>();
        if (p.startsWith(common())) {
            parts.add(COMMON);
            common().relativize(p).forEach(s -> parts.add(s.toString()));
        } else {
            space().relativize(p).forEach(s -> parts.add(s.toString()));
        }
        return nfc(String.join("/", parts.stream().filter(s -> !s.isEmpty()).toList()));
    }

    private static String noteName(Path file) {
        String name = file.getFileName().toString();
        return nfc(name.substring(0, name.length() - EXT.length()));
    }

    public static String cleanName(String raw) {
        String name = nfc(raw == null ? "" : raw.strip());
        if (name.toLowerCase(Locale.ROOT).endsWith(EXT)) {
            name = name.substring(0, name.length() - EXT.length()).strip();
        }
        if (name.isEmpty()) {
            throw new BadRequestException("El nombre es obligatorio.");
        }
        if (name.length() > MAX_NAME) {
            throw new BadRequestException("El nombre no puede pasar de " + MAX_NAME + " caracteres.");
        }
        if (name.startsWith(".") || INVALID_NAME.matcher(name).find()) {
            throw new BadRequestException("El nombre no puede empezar por punto ni llevar \\ / : * ? \" < > | # ^ [ ].");
        }
        return name;
    }

    // ---------- Texto ----------

    /** El Mac guarda los acentos descompuestos (NFD); hacia fuera siempre van compuestos */
    private static String nfc(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFC);
    }

    /** Minúsculas y sin tildes, carácter a carácter (misma longitud: sirve para recortar el extracto) */
    static String fold(String s) {
        String composed = nfc(s);
        StringBuilder out = new StringBuilder(composed.length());
        for (int i = 0; i < composed.length(); i++) {
            String base = Normalizer.normalize(String.valueOf(composed.charAt(i)), Normalizer.Form.NFD);
            out.append(Character.toLowerCase(base.charAt(0)));
        }
        return out.toString();
    }

    private static String snippet(String content, int at, int length) {
        String text = nfc(content);
        int from = Math.max(0, at - SNIPPET);
        int to = Math.min(text.length(), at + length + SNIPPET);
        String piece = text.substring(from, to).replaceAll("\\s+", " ").strip();
        return (from > 0 ? "…" : "") + piece + (to < text.length() ? "…" : "");
    }

    private static OffsetDateTime toDate(long millis) {
        return OffsetDateTime.ofInstant(java.time.Instant.ofEpochMilli(millis), ZoneId.systemDefault());
    }
}
