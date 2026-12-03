package dev.deskout.atlas.work.applications.service;

import dev.deskout.atlas.core.common.exceptions.BadRequestException;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import dev.deskout.atlas.core.common.exceptions.NotFoundException;
import dev.deskout.atlas.work.applications.mapper.ApplicationMapper;
import dev.deskout.atlas.work.applications.model.AppDocumentation;
import dev.deskout.atlas.work.applications.model.AppEnvironment;
import dev.deskout.atlas.work.applications.model.AppLink;
import dev.deskout.atlas.work.applications.model.Application;
import dev.deskout.atlas.work.applications.model.Environment;
import dev.deskout.atlas.work.applications.model.Integration;
import dev.deskout.atlas.work.applications.model.TechLayer;
import dev.deskout.atlas.work.applications.model.Technology;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@AllArgsConstructor
public class ApplicationsService {

    private final ApplicationMapper mapper;

    public List<Application> getAll() {
        return mapper.findAll();
    }

    public Application getById(Long id) {
        Application app = mapper.findById(id);
        if (app == null) {
            throw new NotFoundException("La aplicación no existe.");
        }
        return app;
    }

    public AppDocumentation getDocumentation(Long id) {
        AppDocumentation doc = mapper.findDocumentation(id);
        if (doc == null) {
            throw new NotFoundException("La aplicación no existe.");
        }
        return doc;
    }

    @Transactional
    public AppDocumentation saveDocumentation(Long id, String content) {
        getById(id);
        mapper.updateDocumentation(id, content.isBlank() ? "" : content);
        return getDocumentation(id);
    }

    @Transactional
    public Application create(Application app) {
        normalize(app, null);
        mapper.insert(app);
        saveChildren(app);
        return getById(app.getId());
    }

    @Transactional
    public Application update(Long id, Application app) {
        getById(id);
        app.setId(id);
        normalize(app, id);
        mapper.update(app);
        mapper.deleteProjects(id);
        mapper.deleteTechnologies(id);
        mapper.deleteEnvironments(id);
        mapper.deleteLinks(id);
        mapper.deleteOutgoing(id);
        saveChildren(app);
        return getById(id);
    }

    @Transactional
    public void delete(Long id) {
        getById(id);
        // Sus listas e integraciones (en los dos sentidos) se borran en cascada
        mapper.delete(id);
    }

    private void saveChildren(Application app) {
        Long id = app.getId();
        if (!app.getProjectIds().isEmpty()) {
            mapper.insertProjects(id, app.getProjectIds());
        }
        if (!app.getTechnologies().isEmpty()) {
            mapper.insertTechnologies(id, app.getTechnologies());
        }
        if (!app.getEnvironments().isEmpty()) {
            mapper.insertEnvironments(id, app.getEnvironments());
        }
        if (!app.getLinks().isEmpty()) {
            mapper.insertLinks(id, app.getLinks());
        }
        if (!app.getOutgoing().isEmpty()) {
            mapper.insertIntegrations(id, app.getOutgoing());
        }
    }

    /** Limpia la ficha y comprueba lo que no comprueban las anotaciones. {@code id} es null al crear. */
    void normalize(Application a, Long id) {
        a.setCode(a.getCode().trim().toUpperCase(Locale.ROOT));
        a.setName(a.getName().trim());
        a.setDescription(clean(a.getDescription()));
        a.setBusinessArea(clean(a.getBusinessArea()));
        a.setPhysicalApp(clean(a.getPhysicalApp()));
        a.setBusinessApp(clean(a.getBusinessApp()));
        a.setBusinessAppName(clean(a.getBusinessAppName()));
        a.setProductOwner(clean(a.getProductOwner()));
        a.setRepoUrl(clean(a.getRepoUrl()));
        a.setMainBranch(clean(a.getMainBranch()));
        a.setPipelineUrl(clean(a.getPipelineUrl()));
        // Con un solo proyecto no hay front aparte
        a.setFrontRepoUrl(a.isSingleRepo() ? "" : clean(a.getFrontRepoUrl()));
        a.setFrontMainBranch(a.isSingleRepo() ? "" : clean(a.getFrontMainBranch()));
        a.setFrontPipelineUrl(a.isSingleRepo() ? "" : clean(a.getFrontPipelineUrl()));
        a.setCredentialsLocation(clean(a.getCredentialsLocation()));
        a.setNotes(a.getNotes() == null ? "" : a.getNotes().stripTrailing());

        Long existing = mapper.findIdByCode(a.getCode());
        if (existing != null && !existing.equals(id)) {
            throw new ConflictException("Ya existe una aplicación con el código " + a.getCode() + ".");
        }

        a.setProjectIds(new ArrayList<>(new LinkedHashSet<>(
                a.getProjectIds() == null ? List.of() : a.getProjectIds().stream().filter(Objects::nonNull).toList())));

        List<Technology> techs = new ArrayList<>();
        for (Technology t : orEmpty(a.getTechnologies())) {
            t.setName(t.getName().trim());
            t.setVersion(clean(t.getVersion()));
            if (t.getLayer() == null) {
                t.setLayer(TechLayer.BACK);
            }
            techs.add(t);
        }
        a.setTechnologies(techs);

        a.setEnvironments(normalizeEnvironments(orEmpty(a.getEnvironments()), a.isCloud()));

        List<AppLink> links = new ArrayList<>();
        for (AppLink l : orEmpty(a.getLinks())) {
            l.setLabel(l.getLabel().trim());
            l.setUrl(l.getUrl().trim());
            links.add(l);
        }
        a.setLinks(links);

        List<Integration> outgoing = new ArrayList<>();
        for (Integration g : orEmpty(a.getOutgoing())) {
            if (g.getOtherId().equals(id)) {
                throw new BadRequestException("Una aplicación no se puede integrar consigo misma.");
            }
            g.setDescription(clean(g.getDescription()));
            outgoing.add(g);
        }
        Set<Long> targets = outgoing.stream().map(Integration::getOtherId).collect(Collectors.toSet());
        if (!targets.isEmpty() && mapper.countExisting(targets) != targets.size()) {
            throw new BadRequestException("Alguna integración apunta a una aplicación que ya no existe.");
        }
        a.setOutgoing(outgoing);

        // Lo de solo lectura no se guarda
        a.setIncoming(new ArrayList<>());
    }

    /**
     * Un registro por entorno, en orden; los que vienen vacíos no se guardan. En cloud no hay
     * servidor (host, IP, puerto).
     */
    static List<AppEnvironment> normalizeEnvironments(List<AppEnvironment> envs, boolean cloud) {
        Set<Environment> seen = EnumSet.noneOf(Environment.class);
        List<AppEnvironment> result = new ArrayList<>();
        for (AppEnvironment e : envs) {
            if (!seen.add(e.getEnv())) {
                throw new BadRequestException("El entorno " + e.getEnv() + " está repetido.");
            }
            e.setFrontUrl(clean(e.getFrontUrl()));
            e.setApiUrl(clean(e.getApiUrl()));
            e.setDocsUrl(clean(e.getDocsUrl()));
            e.setHost(cloud ? "" : clean(e.getHost()));
            e.setIp(cloud ? "" : clean(e.getIp()));
            e.setPort(cloud ? "" : clean(e.getPort()));
            e.setDeployPath(clean(e.getDeployPath()));
            e.setDbEngine(clean(e.getDbEngine()));
            e.setDbHost(clean(e.getDbHost()));
            e.setDbName(clean(e.getDbName()));
            e.setDbSchema(clean(e.getDbSchema()));
            e.setLogsPath(clean(e.getLogsPath()));
            e.setVersion(clean(e.getVersion()));
            e.setNotes(clean(e.getNotes()));
            if (!isEmpty(e)) {
                result.add(e);
            }
        }
        result.sort(Comparator.comparing(AppEnvironment::getEnv));
        return result;
    }

    private static boolean isEmpty(AppEnvironment e) {
        return e.getLastDeploy() == null && Stream.of(e.getFrontUrl(), e.getApiUrl(), e.getDocsUrl(), e.getHost(),
                e.getIp(), e.getPort(), e.getDeployPath(), e.getDbEngine(), e.getDbHost(), e.getDbName(),
                e.getDbSchema(), e.getLogsPath(), e.getVersion(), e.getNotes()).allMatch(String::isEmpty);
    }

    private static String clean(String s) {
        return s == null ? "" : s.trim();
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
