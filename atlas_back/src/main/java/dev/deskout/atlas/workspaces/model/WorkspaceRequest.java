package dev.deskout.atlas.workspaces.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class WorkspaceRequest {
    @NotBlank(message = "El nombre es obligatorio.")
    @Size(max = 60, message = "El nombre no puede pasar de 60 caracteres.")
    private String name;
}
