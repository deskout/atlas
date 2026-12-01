package dev.deskout.atlas.workspaces.service;

import com.zaxxer.hikari.HikariDataSource;
import dev.deskout.atlas.core.common.exceptions.ConflictException;
import liquibase.integration.spring.SpringLiquibase;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.jdbc.datasource.AbstractDataSource;

import javax.sql.DataSource;
import java.net.URI;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Una BD de Postgres por espacio, en el mismo servidor que la principal. Guarda un pool de
 * conexiones por BD y hace de DataSource "enrutado": cada conexión va a la BD del espacio abierto.
 */
@Slf4j
public class WorkspaceDatabases extends AbstractDataSource implements AutoCloseable {

    public static final String WORKSPACE_CHANGELOG = "classpath:db/changelog/db.changelog-master.xml";
    /** Compartido + espacio, para la BD principal (ver main-master.xml) */
    public static final String MAIN_CHANGELOG = "classpath:db/changelog/main-master.xml";
    private static final Pattern DB_NAME = Pattern.compile("^[a-z][a-z0-9_]{0,62}$");

    private final String jdbcUrl;
    private final String username;
    private final String password;
    private final CurrentWorkspace current;
    private final Map<String, HikariDataSource> pools = new ConcurrentHashMap<>();

    public WorkspaceDatabases(String jdbcUrl, String username, String password, CurrentWorkspace current) {
        this.jdbcUrl = jdbcUrl;
        this.username = username;
        this.password = password;
        this.current = current;
    }

    // ---------- DataSource enrutado ----------

    @Override
    public Connection getConnection() throws SQLException {
        return pool(current.dbName()).getConnection();
    }

    @Override
    public Connection getConnection(String user, String pass) throws SQLException {
        return getConnection();
    }

    /** El pool de una BD (se crea la primera vez) */
    public DataSource pool(String dbName) {
        return pools.computeIfAbsent(dbName, db -> {
            HikariDataSource ds = new HikariDataSource();
            ds.setJdbcUrl(urlFor(db));
            ds.setUsername(username);
            ds.setPassword(password);
            ds.setPoolName("atlas-" + db);
            ds.setMaximumPoolSize(5);
            ds.setMinimumIdle(0);
            ds.setIdleTimeout(120_000);
            return ds;
        });
    }

    public void closePool(String dbName) {
        HikariDataSource ds = pools.remove(dbName);
        if (ds != null) {
            ds.close();
        }
    }

    @Override
    public void close() {
        pools.values().forEach(HikariDataSource::close);
        pools.clear();
    }

    // ---------- BD ----------

    public String mainDb() {
        return dbNameOf(jdbcUrl);
    }

    /** Pone una BD al día con las migraciones de Liquibase */
    public void migrate(String dbName, String changelog) {
        SpringLiquibase liquibase = new SpringLiquibase();
        liquibase.setDataSource(pool(dbName));
        liquibase.setChangeLog(changelog);
        liquibase.setResourceLoader(new DefaultResourceLoader());
        try {
            liquibase.afterPropertiesSet();
        } catch (Exception e) {
            throw new IllegalStateException("No se ha podido migrar la BD " + dbName + ": " + e.getMessage(), e);
        }
    }

    public void createDatabase(String dbName) {
        checkName(dbName);
        try (Connection c = pool(mainDb()).getConnection(); Statement st = c.createStatement()) {
            c.setAutoCommit(true);
            st.execute("CREATE DATABASE \"" + dbName + "\" ENCODING 'UTF8' TEMPLATE template0");
        } catch (SQLException e) {
            if ("42501".equals(e.getSQLState())) {
                throw new ConflictException("Tu usuario de Postgres no puede crear bases de datos. "
                        + "Dale permiso con: ALTER ROLE " + username + " CREATEDB;");
            }
            throw new ConflictException("No se ha podido crear la BD " + dbName + ": " + e.getMessage());
        }
    }

    public void dropDatabase(String dbName) {
        checkName(dbName);
        if (dbName.equals(mainDb())) {
            throw new IllegalArgumentException("La BD principal no se borra.");
        }
        closePool(dbName);
        try (Connection c = pool(mainDb()).getConnection(); Statement st = c.createStatement()) {
            c.setAutoCommit(true);
            st.execute("DROP DATABASE IF EXISTS \"" + dbName + "\" WITH (FORCE)");
        } catch (SQLException e) {
            throw new ConflictException("No se ha podido borrar la BD " + dbName + ": " + e.getMessage());
        }
    }

    public boolean databaseExists(String dbName) {
        try (Connection c = pool(mainDb()).getConnection();
             var ps = c.prepareStatement("SELECT 1 FROM pg_database WHERE datname = ?")) {
            ps.setString(1, dbName);
            try (var rs = ps.executeQuery()) {
                return rs.next();
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---------- Para pg_dump / pg_restore ----------

    public String host() {
        return uri().getHost();
    }

    public int port() {
        return uri().getPort() > 0 ? uri().getPort() : 5432;
    }

    public String username() {
        return username;
    }

    public String password() {
        return password;
    }

    // ---------- Utilidades ----------

    private static void checkName(String dbName) {
        if (!DB_NAME.matcher(dbName).matches()) {
            throw new IllegalArgumentException("Nombre de BD no válido: " + dbName);
        }
    }

    private URI uri() {
        return URI.create(jdbcUrl.substring("jdbc:".length()));
    }

    static String dbNameOf(String jdbcUrl) {
        String path = URI.create(jdbcUrl.substring("jdbc:".length())).getPath();
        return path.replaceFirst("^/", "");
    }

    /** La misma URL que la principal, con otra BD (conserva los parámetros) */
    String urlFor(String dbName) {
        int start = jdbcUrl.indexOf('/', jdbcUrl.indexOf("//") + 2);
        int end = jdbcUrl.indexOf('?', start);
        return jdbcUrl.substring(0, start + 1) + dbName + (end < 0 ? "" : jdbcUrl.substring(end));
    }
}
