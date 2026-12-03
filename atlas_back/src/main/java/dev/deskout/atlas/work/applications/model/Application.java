package dev.deskout.atlas.work.applications.model;

import dev.deskout.atlas.core.common.model.Core;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Ficha de una aplicación: qué es, con qué está hecha, dónde está desplegada y con quién habla.
 * Se guarda entera: las listas (tecnologías, entornos, enlaces, proyectos e integraciones
 * salientes) sustituyen a las que hubiera.
 */
@Getter
@Setter
@NoArgsConstructor
public class Application extends Core<Long> {

    @NotBlank(message = "El código es obligatorio.")
    @Size(max = 20, message = "El código no puede pasar de 20 caracteres.")
    @Pattern(regexp = "^\\s*[A-Za-z0-9_-]+\\s*$", message = "El código solo admite letras, números, - y _.")
    private String code;

    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 160, message = "El nombre no puede pasar de 160 caracteres.")
    private String name;

    private String description;

    @NotNull(message = "El tipo es obligatorio.")
    private ApplicationKind kind;

    @NotNull(message = "El estado es obligatorio.")
    private ApplicationStatus status;

    @NotNull(message = "La criticidad es obligatoria.")
    private Criticality criticality;

    @Size(max = 160, message = "El área de negocio no puede pasar de 160 caracteres.")
    private String businessArea;

    /** Código de la aplicación física; con back y front separados, el del back */
    @Size(max = 160, message = "El código de la aplicación física no puede pasar de 160 caracteres.")
    private String physicalApp;

    /** Nombre de la aplicación física; con back y front separados, el del back */
    @Size(max = 160, message = "El nombre de la aplicación física no puede pasar de 160 caracteres.")
    private String physicalAppName;

    /** Código de la aplicación física del front; vacío con un solo proyecto */
    @Size(max = 160, message = "El código de la aplicación física del front no puede pasar de 160 caracteres.")
    private String frontPhysicalApp;

    /** Nombre de la aplicación física del front; vacío con un solo proyecto */
    @Size(max = 160, message = "El nombre de la aplicación física del front no puede pasar de 160 caracteres.")
    private String frontPhysicalAppName;

    /** Código de la aplicación de negocio */
    @Size(max = 160, message = "El código de la aplicación de negocio no puede pasar de 160 caracteres.")
    private String businessApp;

    @Size(max = 160, message = "El nombre de la aplicación de negocio no puede pasar de 160 caracteres.")
    private String businessAppName;

    private Long techOwnerId;
    private Long businessOwnerId;

    /** Nombre de una persona del grupo "Clientes" (se guarda el nombre, no el id) */
    @Size(max = 160, message = "El Product Owner no puede pasar de 160 caracteres.")
    private String productOwner;

    /** En cloud: sin servidor propio (se despliega en ITNow) */
    private boolean cloud;

    /** Back y front en un mismo proyecto. Lo normal es que vayan separados (false) */
    private boolean singleRepo;

    /** Con back y front separados, repoUrl, mainBranch y pipelineUrl son los del back */
    private String repoUrl;

    @Size(max = 120, message = "La rama no puede pasar de 120 caracteres.")
    private String mainBranch;

    private String pipelineUrl;

    private String frontRepoUrl;

    @Size(max = 120, message = "La rama del front no puede pasar de 120 caracteres.")
    private String frontMainBranch;

    private String frontPipelineUrl;

    /** Dónde están las credenciales (nunca las credenciales) */
    private String credentialsLocation;

    /** Markdown: runbook, cómo desplegar, problemas conocidos… */
    private String notes;

    private List<Long> projectIds = new ArrayList<>();

    @Valid
    private List<Technology> technologies = new ArrayList<>();

    @Valid
    private List<AppEnvironment> environments = new ArrayList<>();

    @Valid
    private List<AppLink> links = new ArrayList<>();

    /** Aplicaciones a las que llama esta */
    @Valid
    private List<Integration> outgoing = new ArrayList<>();

    /** Solo lectura */
    private List<Integration> incoming = new ArrayList<>();
    private String techOwnerName;
    private String businessOwnerName;
    /** Solo lectura: si tiene documentación escrita (el texto va aparte) */
    private boolean hasDocumentation;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
