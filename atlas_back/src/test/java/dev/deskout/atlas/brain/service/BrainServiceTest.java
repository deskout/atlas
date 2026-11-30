package dev.deskout.atlas.brain.service;

import dev.deskout.atlas.brain.model.BrainNode;
import dev.deskout.atlas.brain.model.BrainNote;
import dev.deskout.atlas.brain.model.CreateRequest;
import dev.deskout.atlas.brain.model.MoveRequest;
import dev.deskout.atlas.brain.model.SaveNoteRequest;
import dev.deskout.atlas.brain.model.SearchHit;
import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BrainServiceTest {

    @TempDir
    Path root;

    BrainService brain;
    String space = "Banca";

    @BeforeEach
    void setUp() {
        brain = new BrainService(root.toString(), () -> space);
    }

    private static CreateRequest create(String folder, String name) {
        CreateRequest r = new CreateRequest();
        r.setFolder(folder);
        r.setName(name);
        return r;
    }

    private static SaveNoteRequest save(String content, long version) {
        SaveNoteRequest r = new SaveNoteRequest();
        r.setContent(content);
        r.setVersion(version);
        return r;
    }

    @Test
    void treeCreatesBaseFoldersAndHidesDotFiles() throws Exception {
        Files.createDirectories(root.resolve(".obsidian"));
        Files.createDirectories(root.resolve("Común"));
        Files.writeString(root.resolve("Común/Git.md"), "x");
        Files.writeString(root.resolve("Común/foto.png"), "x");
        List<BrainNode> tree = brain.tree();
        assertEquals(List.of("Común", "Proyectos"), tree.stream().map(BrainNode::getName).toList());
        assertEquals("Común/Git.md", tree.get(0).getChildren().get(0).getPath());
        assertEquals(1, tree.get(0).getChildren().size());
    }

    @Test
    void createSaveAndReadAsPlainMarkdownFile() throws Exception {
        BrainNote note = brain.createNote(create("Proyectos/API", "Despliegue.md"));
        assertEquals("Proyectos/API/Despliegue.md", note.getPath());
        assertEquals("Despliegue", note.getName());
        BrainNote saved = brain.save(note.getPath(), save("# Hola\n", note.getVersion()));
        assertEquals("# Hola\n", Files.readString(root.resolve("Banca/Proyectos/API/Despliegue.md")));
        assertEquals("# Hola\n", brain.getNote(saved.getPath()).getContent());
        assertThrows(ConflictException.class, () -> brain.createNote(create("Proyectos/API", "Despliegue")));
    }

    @Test
    void doesNotOverwriteChangesMadeOutside() throws Exception {
        BrainNote note = brain.createNote(create("Común", "Nota"));
        Path file = root.resolve("Común/Nota.md");
        Files.writeString(file, "desde Obsidian");
        Files.setLastModifiedTime(file, FileTime.fromMillis(note.getVersion() + 5000));
        assertThrows(ConflictException.class, () -> brain.save(note.getPath(), save("pisado", note.getVersion())));
        assertEquals("desde Obsidian", Files.readString(file));
    }

    @Test
    void rejectsPathsOutsideTheVault() {
        assertThrows(BadRequestException.class, () -> brain.getNote("../secreto.md"));
        assertThrows(BadRequestException.class, () -> brain.getNote("Común/../../x.md"));
        assertThrows(BadRequestException.class, () -> brain.getNote(".obsidian/app.md"));
        assertThrows(BadRequestException.class, () -> brain.createNote(create("Común", "a/b")));
        assertThrows(BadRequestException.class, () -> brain.createNote(create("Común", "[[x]]")));
    }

    @Test
    void moveRenameAndTrash() throws Exception {
        brain.tree();
        brain.createNote(create("Común", "Idea"));
        String moved = brain.move(move("Común/Idea.md", "Proyectos/WEB", "Idea buena"));
        assertEquals("Proyectos/WEB/Idea buena.md", moved);
        brain.deleteNote(moved);
        assertFalse(Files.exists(root.resolve(moved)));
        assertTrue(Files.exists(root.resolve(".trash/Idea buena.md")));
        assertThrows(BadRequestException.class, () -> brain.move(move("Común", "", "Otro")));
    }

    @Test
    void foldersAreOnlyDeletedWhenEmpty() throws Exception {
        String folder = brain.createFolder(create("Común", "Recetas"));
        brain.createNote(create(folder, "Tortilla"));
        assertThrows(ConflictException.class, () -> brain.deleteFolder(folder));
        brain.deleteNote(folder + "/Tortilla.md");
        Files.writeString(root.resolve(folder).resolve(".DS_Store"), "");
        brain.deleteFolder(folder);
        assertFalse(Files.exists(root.resolve(folder)));
        assertThrows(BadRequestException.class, () -> brain.deleteFolder("Común"));
    }

    @Test
    void projectFolderFollowsTheCode() throws Exception {
        brain.createNote(create("Proyectos/API", "Nota"));
        brain.renameProjectFolder("API", "APP");
        assertTrue(Files.exists(root.resolve("Banca/Proyectos/APP/Nota.md")));
    }

    @Test
    void searchIgnoresCaseAndAccentsAndRanksNamesFirst() throws Exception {
        brain.createNote(create("Común", "Otra"));
        Files.writeString(root.resolve("Común/Otra.md"), "Hay que revisar la CONFIGURACIÓN del servidor");
        brain.createNote(create("Común", "Configuración"));
        List<SearchHit> hits = brain.search("configuracion");
        assertEquals(List.of("Configuración", "Otra"), hits.stream().map(SearchHit::getName).toList());
        assertTrue(hits.get(1).getSnippet().contains("CONFIGURACIÓN"));
    }

    @Test
    void searchFindsFoldersFirst() throws Exception {
        brain.createNote(create("Proyectos/CSO", "Arquitectura"));
        Files.createDirectories(root.resolve(".trash/CSO viejo"));
        brain.createNote(create("Común", "Notas CSO"));
        List<SearchHit> hits = brain.search("cso");
        assertEquals(List.of("CSO", "Notas CSO"), hits.stream().map(SearchHit::getName).toList());
        assertEquals(BrainNode.Type.FOLDER, hits.get(0).getType());
        assertEquals("Proyectos/CSO", hits.get(0).getPath());
    }

    @Test
    void commonIsSharedAndProjectsArePerSpace() throws Exception {
        brain.createNote(create("Común", "Guía"));
        brain.createNote(create("Proyectos/API", "Banca API"));
        space = "Seguros";
        List<BrainNode> tree = brain.tree();
        assertEquals("Común/Guía.md", tree.get(0).getChildren().get(0).getPath());
        assertTrue(tree.get(1).getChildren().isEmpty(), "Proyectos de Seguros vacío");
        assertTrue(Files.exists(root.resolve("Común/Guía.md")));
        assertTrue(Files.exists(root.resolve("Banca/Proyectos/API/Banca API.md")));
        assertEquals(List.of("Guía"), brain.search("guia").stream().map(SearchHit::getName).toList());
        assertTrue(brain.search("banca").isEmpty());
    }

    @Test
    void commonNameIsReservedInsideSpace() {
        assertThrows(BadRequestException.class, () -> brain.createFolder(create("", "común")));
    }

    @Test
    void adoptRootMovesLegacyContentIntoTheSpace() throws Exception {
        Files.createDirectories(root.resolve("Proyectos/API"));
        Files.writeString(root.resolve("Proyectos/API/Vieja.md"), "x");
        Files.createDirectories(root.resolve("Común"));
        Files.createDirectories(root.resolve(".obsidian"));
        brain.adoptRoot("Principal");
        assertTrue(Files.exists(root.resolve("Principal/Proyectos/API/Vieja.md")));
        assertTrue(Files.isDirectory(root.resolve("Común")));
        assertTrue(Files.isDirectory(root.resolve(".obsidian")));
        assertFalse(Files.exists(root.resolve("Proyectos")));
    }

    @Test
    void spacesCanBeRenamedAndTrashed() throws Exception {
        brain.createNote(create("Proyectos/API", "Nota"));
        brain.renameSpace("Banca", "Banca 2026");
        assertTrue(Files.exists(root.resolve("Banca 2026/Proyectos/API/Nota.md")));
        brain.trashSpace("Banca 2026");
        assertFalse(Files.exists(root.resolve("Banca 2026")));
        try (var list = Files.list(root.resolve(".trash"))) {
            assertTrue(list.anyMatch(p -> p.getFileName().toString().startsWith("Banca 2026 ")));
        }
    }

    private static MoveRequest move(String path, String folder, String name) {
        MoveRequest r = new MoveRequest();
        r.setPath(path);
        r.setFolder(folder);
        r.setName(name);
        return r;
    }
}
