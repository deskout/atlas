package dev.deskout.atlas.workspaces.service;

import dev.deskout.atlas.workspaces.model.Workspace;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import javax.sql.DataSource;
import java.time.OffsetDateTime;
import java.util.List;

/** La lista de espacios (core.workspaces), en la BD principal. */
public class WorkspaceRegistry {

    private static final String COLUMNS =
            "workspace_id, name, db_name, brain_folder, is_current, created_at, last_opened_at";

    private final JdbcTemplate jdbc;
    private final String mainDb;

    public WorkspaceRegistry(DataSource shared, String mainDb) {
        this.jdbc = new JdbcTemplate(shared);
        this.mainDb = mainDb;
    }

    private final RowMapper<Workspace> mapper = (rs, i) -> toWorkspace(rs);

    private Workspace toWorkspace(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Workspace(
                rs.getLong("workspace_id"),
                rs.getString("name"),
                rs.getString("db_name"),
                rs.getString("brain_folder"),
                rs.getBoolean("is_current"),
                rs.getString("db_name").equals(mainDb),
                rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("last_opened_at", OffsetDateTime.class));
    }

    public List<Workspace> findAll() {
        return jdbc.query("SELECT " + COLUMNS + " FROM core.workspaces ORDER BY lower(name)", mapper);
    }

    public Workspace findById(long id) {
        return jdbc.query("SELECT " + COLUMNS + " FROM core.workspaces WHERE workspace_id = ?", mapper, id)
                .stream().findFirst().orElse(null);
    }

    public Workspace findCurrent() {
        return jdbc.query("SELECT " + COLUMNS + " FROM core.workspaces WHERE is_current", mapper)
                .stream().findFirst().orElse(null);
    }

    public boolean nameTaken(String name, Long exceptId) {
        Integer count = jdbc.queryForObject(
                "SELECT count(*) FROM core.workspaces WHERE lower(name) = lower(?) AND workspace_id <> ?",
                Integer.class, name, exceptId == null ? -1 : exceptId);
        return count != null && count > 0;
    }

    public boolean dbTaken(String dbName) {
        Integer count = jdbc.queryForObject(
                "SELECT count(*) FROM core.workspaces WHERE db_name = ?", Integer.class, dbName);
        return count != null && count > 0;
    }

    public Workspace insert(String name, String dbName, String brainFolder, boolean current) {
        Long id = jdbc.queryForObject("""
                INSERT INTO core.workspaces (name, db_name, brain_folder, is_current, last_opened_at)
                VALUES (?, ?, ?, ?, CASE WHEN ? THEN now() END)
                RETURNING workspace_id""", Long.class, name, dbName, brainFolder, current, current);
        return findById(id);
    }

    public void rename(long id, String name, String brainFolder) {
        jdbc.update("UPDATE core.workspaces SET name = ?, brain_folder = ? WHERE workspace_id = ?",
                name, brainFolder, id);
    }

    /** Marca un espacio como el abierto (y desmarca el anterior) */
    public void markCurrent(long id) {
        jdbc.update("UPDATE core.workspaces SET is_current = false WHERE is_current AND workspace_id <> ?", id);
        jdbc.update("UPDATE core.workspaces SET is_current = true, last_opened_at = now() WHERE workspace_id = ?", id);
    }

    public void delete(long id) {
        jdbc.update("DELETE FROM core.workspaces WHERE workspace_id = ?", id);
    }

    public JdbcTemplate jdbc() {
        return jdbc;
    }
}
