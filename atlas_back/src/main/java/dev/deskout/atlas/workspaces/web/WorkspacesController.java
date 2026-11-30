package dev.deskout.atlas.workspaces.web;

import dev.deskout.atlas.workspaces.model.Workspace;
import dev.deskout.atlas.workspaces.model.WorkspaceRequest;
import dev.deskout.atlas.workspaces.service.WorkspaceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/workspaces")
@AllArgsConstructor
public class WorkspacesController {

    private final WorkspaceService workspaceService;

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<Workspace> getAll() {
        return workspaceService.getAll();
    }

    @GetMapping(value = "/current", produces = MediaType.APPLICATION_JSON_VALUE)
    public Workspace current() {
        return workspaceService.getCurrent();
    }

    /** Espacio nuevo y vacío (con todas las tablas). No se abre solo. */
    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Workspace> create(@Valid @RequestBody WorkspaceRequest request) {
        return new ResponseEntity<>(workspaceService.create(request.getName()), HttpStatus.CREATED);
    }

    @PutMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Workspace rename(@PathVariable Long id, @Valid @RequestBody WorkspaceRequest request) {
        return workspaceService.rename(id, request.getName());
    }

    @PostMapping(value = "/{id}/open", produces = MediaType.APPLICATION_JSON_VALUE)
    public Workspace open(@PathVariable Long id) {
        return workspaceService.open(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        workspaceService.delete(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    /** Descarga un .zip con la BD y las notas del espacio */
    @GetMapping("/{id}/export")
    public ResponseEntity<StreamingResponseBody> export(@PathVariable Long id) {
        String fileName = workspaceService.exportFileName(id);
        StreamingResponseBody body = out -> workspaceService.export(id, out);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(fileName, StandardCharsets.UTF_8).build().toString())
                .body(body);
    }

    /** El cuerpo es el .zip tal cual (sin multipart): se procesa en streaming */
    @PostMapping(value = "/import", produces = MediaType.APPLICATION_JSON_VALUE,
            consumes = {"application/zip", "application/x-zip-compressed", MediaType.APPLICATION_OCTET_STREAM_VALUE})
    public ResponseEntity<Workspace> importZip(@RequestParam(required = false) String name,
                                               HttpServletRequest request) throws IOException {
        return new ResponseEntity<>(workspaceService.importZip(request.getInputStream(), name), HttpStatus.CREATED);
    }
}
