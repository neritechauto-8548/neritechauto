package com.neritech.saas;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
public abstract class AbstractIntegrationTest {

    // Prefere um PostgreSQL local isolado quando informado, permitindo executar a suíte
    // sem Docker. Sem essa configuração, mantém o comportamento padrão com Testcontainers.
    private static final String localDatabaseUrl = System.getenv("NERITECH_TEST_DATABASE_URL");
    private static final String localDatabaseUsername = System.getenv("NERITECH_TEST_DATABASE_USERNAME");
    private static final String localDatabasePassword = System.getenv("NERITECH_TEST_DATABASE_PASSWORD");
    static final PostgreSQLContainer<?> postgres = localDatabaseUrl == null || localDatabaseUrl.isBlank()
            ? new PostgreSQLContainer<>("postgres:16-alpine")
            : null;

    static {
        if (postgres != null) {
            postgres.start();
        }
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        if (postgres != null) {
            registry.add("spring.datasource.url", postgres::getJdbcUrl);
            registry.add("spring.datasource.username", postgres::getUsername);
            registry.add("spring.datasource.password", postgres::getPassword);
            registry.add("spring.flyway.url", postgres::getJdbcUrl);
            registry.add("spring.flyway.user", postgres::getUsername);
            registry.add("spring.flyway.password", postgres::getPassword);
            return;
        }

        registry.add("spring.datasource.url", () -> localDatabaseUrl);
        registry.add("spring.datasource.username", () -> localDatabaseUsername);
        registry.add("spring.datasource.password", () -> localDatabasePassword);
        registry.add("spring.flyway.url", () -> localDatabaseUrl);
        registry.add("spring.flyway.user", () -> localDatabaseUsername);
        registry.add("spring.flyway.password", () -> localDatabasePassword);
    }
}
