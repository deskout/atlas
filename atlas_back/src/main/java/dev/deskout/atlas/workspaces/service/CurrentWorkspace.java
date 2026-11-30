package dev.deskout.atlas.workspaces.service;

import dev.deskout.atlas.workspaces.model.Workspace;

/**
 * El espacio abierto. Atlas lo usa una sola persona, así que es global: al cambiar de espacio,
 * todas las peticiones pasan a ir a su BD y a su carpeta del cerebro.
 */
public class CurrentWorkspace {

    private volatile Workspace workspace;

    public Workspace get() {
        Workspace w = workspace;
        if (w == null) {
            throw new IllegalStateException("No hay ningún espacio abierto.");
        }
        return w;
    }

    public void set(Workspace workspace) {
        this.workspace = workspace;
    }

    public String dbName() {
        return get().getDbName();
    }

    public String brainFolder() {
        return get().getBrainFolder();
    }
}
