package com.neritech.saas;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.regex.Pattern;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
public abstract class AbstractIntegrationTest {

    // Prefere um PostgreSQL local isolado quando informado, permitindo executar a suíte
    // sem Docker. Sem essa configuração, mantém o comportamento padrão com Testcontainers.
    private static final String localDatabaseUrl = validarUrlBancoDeTeste(System.getenv("NERITECH_TEST_DATABASE_URL"));
    private static final String localDatabaseUsername = System.getenv("NERITECH_TEST_DATABASE_USERNAME");
    private static final String localDatabasePassword = System.getenv("NERITECH_TEST_DATABASE_PASSWORD");
    static final PostgreSQLContainer<?> postgres = localDatabaseUrl == null || localDatabaseUrl.isBlank()
            ? new PostgreSQLContainer<>("postgres:16-alpine")
            : null;

    private static String validarUrlBancoDeTeste(String url) {
        if (url == null || url.isBlank()) return null;
        Pattern permitida = Pattern.compile(
                "(?i)^jdbc:postgresql://(?:localhost|127\\.0\\.0\\.1)(?::\\d+)?/(?:test|[a-z0-9_-]*_test)(?:\\?.*)?$");
        if (!permitida.matcher(url.trim()).matches()) {
            throw new IllegalArgumentException(
                    "NERITECH_TEST_DATABASE_URL deve apontar para localhost e um banco chamado test ou terminado em _test; "
                            + "o teste foi interrompido antes de conectar para proteger bancos de desenvolvimento/produção.");
        }
        return url.trim();
    }

    static {
        if (postgres != null) {
            postgres.start();
        }
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.flyway.clean-disabled", () -> true);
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
