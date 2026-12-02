package dev.deskout.atlas.workspaces.config;

import dev.deskout.atlas.brain.service.BrainService;
import dev.deskout.atlas.team.holidays.mapper.HolidayMapper;
import dev.deskout.atlas.team.people.mapper.CommonPeopleMapper;
import dev.deskout.atlas.workspaces.model.Workspace;
import dev.deskout.atlas.workspaces.service.CurrentWorkspace;
import dev.deskout.atlas.workspaces.service.WorkspaceDatabases;
import dev.deskout.atlas.workspaces.service.WorkspaceRegistry;
import lombok.extern.slf4j.Slf4j;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.annotation.MapperScan;
import org.mybatis.spring.boot.autoconfigure.SpringBootVFS;
import org.mybatis.spring.mapper.MapperFactoryBean;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;

import javax.sql.DataSource;
import java.util.List;

/**
 * Bases de datos por espacio de trabajo:
 * <ul>
 *   <li>{@code dataSource} (principal): enruta cada conexión a la BD del espacio abierto.
 *       Todos los mappers lo usan…</li>
 *   <li>…salvo los festivos y los grupos Comunes de Personas, que son de todos los espacios y van
 *       siempre a la BD principal ({@code sharedDataSource}, la de spring.datasource.url), junto
 *       con la lista de espacios.</li>
 * </ul>
 * Liquibase no lo lanza Spring Boot: aquí se migra la principal y cada espacio al arrancar.
 */
@Slf4j
@org.springframework.context.annotation.Configuration
@MapperScan(basePackages = "dev.deskout.atlas", annotationClass = Mapper.class, sqlSessionFactoryRef = "sqlSessionFactory")
public class DatabaseConfig {

    public static final String FIRST_WORKSPACE = "Principal";

    @Bean
    public CurrentWorkspace currentWorkspace() {
        return new CurrentWorkspace();
    }

    @Bean(destroyMethod = "close")
    public WorkspaceDatabases workspaceDatabases(@Value("${spring.datasource.url}") String url,
                                                 @Value("${spring.datasource.username}") String username,
                                                 @Value("${spring.datasource.password:}") String password,
                                                 CurrentWorkspace current) {
        return new WorkspaceDatabases(url, username, password, current);
    }

    @Bean(destroyMethod = "")
    public DataSource sharedDataSource(WorkspaceDatabases databases) {
        return databases.pool(databases.mainDb());
    }

    /**
     * Arranque: lista de espacios en la principal; la primera vez, lo que ya había pasa a ser el
     * espacio "Principal" (su BD es la principal y sus notas se mueven a cerebro/Principal).
     */
    @Bean
    public WorkspaceRegistry workspaceRegistry(WorkspaceDatabases databases,
                                               @Qualifier("sharedDataSource") DataSource shared,
                                               CurrentWorkspace current,
                                               BrainService brain) {
        String main = databases.mainDb();
        databases.migrate(main, WorkspaceDatabases.MAIN_CHANGELOG);
        WorkspaceRegistry registry = new WorkspaceRegistry(shared, main);

        if (registry.findAll().isEmpty()) {
            log.info("Primer arranque con espacios: los datos actuales pasan al espacio «{}»", FIRST_WORKSPACE);
            registry.insert(FIRST_WORKSPACE, main, FIRST_WORKSPACE, true);
            brain.adoptRoot(FIRST_WORKSPACE);
        }
        List<Workspace> all = registry.findAll();
        Workspace open = registry.findCurrent();
        if (open == null) {
            open = all.stream().filter(Workspace::isMain).findFirst().orElse(all.get(0));
            registry.markCurrent(open.getId());
            open = registry.findById(open.getId());
        }
        current.set(open);

        for (Workspace w : all) {
            if (w.getDbName().equals(main)) {
                continue; // ya migrada arriba con MAIN_CHANGELOG
            }
            if (databases.databaseExists(w.getDbName())) {
                databases.migrate(w.getDbName(), WorkspaceDatabases.WORKSPACE_CHANGELOG);
            } else {
                log.warn("La BD {} del espacio «{}» no existe", w.getDbName(), w.getName());
            }
        }
        log.info("Espacio abierto: «{}» (BD {})", open.getName(), open.getDbName());
        return registry;
    }

    /** El de todo Atlas: la BD del espacio abierto. Depende del registro para arrancar después. */
    @Bean(destroyMethod = "")
    @Primary
    public DataSource dataSource(WorkspaceDatabases databases, WorkspaceRegistry registry) {
        return databases;
    }

    @Bean
    @Primary
    public PlatformTransactionManager transactionManager(DataSource dataSource) {
        return new DataSourceTransactionManager(dataSource);
    }

    @Bean
    public PlatformTransactionManager sharedTransactionManager(@Qualifier("sharedDataSource") DataSource shared) {
        return new DataSourceTransactionManager(shared);
    }

    @Bean
    @Primary
    public SqlSessionFactory sqlSessionFactory(DataSource dataSource) throws Exception {
        SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
        factory.setDataSource(dataSource);
        factory.setVfs(SpringBootVFS.class);
        factory.setConfigLocation(new ClassPathResource("mybatis/mybatis-config.xml"));
        factory.setMapperLocations(new PathMatchingResourcePatternResolver()
                .getResources("classpath:mybatis/mappers/**/*.xml"));
        factory.setTypeAliasesPackage("dev.deskout.atlas");
        return factory.getObject();
    }

    @Bean
    public SqlSessionFactory sharedSqlSessionFactory(@Qualifier("sharedDataSource") DataSource shared) throws Exception {
        SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
        factory.setDataSource(shared);
        factory.setVfs(SpringBootVFS.class);
        Configuration configuration = new Configuration();
        configuration.setMapUnderscoreToCamelCase(true);
        configuration.setDefaultStatementTimeout(30);
        factory.setConfiguration(configuration);
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        factory.setMapperLocations(
                resolver.getResource("classpath:mybatis/mappers/dev/deskout/atlas/team/holidays/mapper/HolidayMapper.xml"),
                resolver.getResource("classpath:mybatis/mappers/dev/deskout/atlas/team/people/mapper/CommonPeopleMapper.xml"));
        return factory.getObject();
    }

    /** Festivos: compartidos por todos los espacios, siempre en la BD principal */
    @Bean
    public MapperFactoryBean<HolidayMapper> holidayMapper(
            @Qualifier("sharedSqlSessionFactory") SqlSessionFactory shared) {
        MapperFactoryBean<HolidayMapper> bean = new MapperFactoryBean<>(HolidayMapper.class);
        bean.setSqlSessionFactory(shared);
        return bean;
    }

    /** Grupos Comunes de Personas: compartidos por todos los espacios, siempre en la BD principal */
    @Bean
    public MapperFactoryBean<CommonPeopleMapper> commonPeopleMapper(
            @Qualifier("sharedSqlSessionFactory") SqlSessionFactory shared) {
        MapperFactoryBean<CommonPeopleMapper> bean = new MapperFactoryBean<>(CommonPeopleMapper.class);
        bean.setSqlSessionFactory(shared);
        return bean;
    }
}
