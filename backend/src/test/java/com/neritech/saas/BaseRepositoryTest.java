package com.neritech.saas;

import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import com.neritech.saas.common.tenancy.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
public abstract class BaseRepositoryTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private GrupoUsuarioRepository gruposUsuarios;

    protected long criarEmpresaPersistida() {
        return TestDataBuilder.criarEmpresaPersistida(jdbc);
    }

    protected TestDataBuilder.UsuarioBuilder usuarioComGrupo(long empresaId) {
        TenantContext.setCurrentTenant(empresaId);
        var grupo = gruposUsuarios.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaId).build());
        return TestDataBuilder.umUsuario().comEmpresaId(empresaId).comGrupo(grupo);
    }

    @BeforeEach
    @AfterEach
    void clearTenantBetweenRepositoryTests() {
        TenantContext.clear();
    }

    // Singleton por classe-base: mantém o banco vivo enquanto o Spring reutiliza o contexto
    // entre classes de teste, evitando conexões para containers já encerrados.
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        postgres.start();
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", postgres::getUsername);
        registry.add("spring.flyway.password", postgres::getPassword);
    }
}
