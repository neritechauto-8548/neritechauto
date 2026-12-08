package com.neritech.saas.portalCliente;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class PortalNotificacoesMigrationUpgradeTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("portal_notificacoes_upgrade")
            .withUsername("portal_test")
            .withPassword("portal_test");

    @Test
    void upgradeFromV402CreatesNotificationSchemaAndPreservesExistingRows() throws Exception {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion("402"))
                .load()
                .migrate();

        long empresaId;
        try (Connection connection = connection(); Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery("""
                     INSERT INTO public.empresa
                         (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal)
                     VALUES ('00000000000403', 'Oficina upgrade', 'Oficina upgrade sintética', true, now(), false)
                     RETURNING id
                     """)) {
            assertThat(result.next()).isTrue();
            empresaId = result.getLong(1);
        }

        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .load()
                .migrate();

        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            assertThat(scalarInt(statement, """
                    SELECT version::integer FROM public.flyway_schema_history
                    WHERE success ORDER BY installed_rank DESC LIMIT 1
                    """)).isEqualTo(403);
            assertThat(scalarInt(statement, "SELECT count(*)::integer FROM public.empresa WHERE id=" + empresaId))
                    .as("dados de empresa existentes antes do upgrade permanecem íntegros")
                    .isEqualTo(1);
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer FROM information_schema.tables
                    WHERE table_schema='public' AND table_name='notificacoes_portal'
                    """)).isEqualTo(1);
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer FROM information_schema.table_constraints
                    WHERE table_schema='public' AND table_name='notificacoes_portal'
                      AND constraint_name='uq_notificacoes_portal_idempotencia'
                    """)).isEqualTo(1);
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer FROM pg_indexes
                    WHERE schemaname='public' AND tablename='notificacoes_portal'
                      AND indexname='idx_notificacoes_portal_vinculo_nao_lida'
                    """)).isEqualTo(1);
        }
    }

    private static Connection connection() throws Exception {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private static int scalarInt(Statement statement, String sql) throws Exception {
        try (ResultSet result = statement.executeQuery(sql)) {
            assertThat(result.next()).isTrue();
            return result.getInt(1);
        }
    }
}
