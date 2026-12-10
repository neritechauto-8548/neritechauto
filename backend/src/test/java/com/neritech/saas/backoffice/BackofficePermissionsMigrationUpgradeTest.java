package com.neritech.saas.backoffice;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class BackofficePermissionsMigrationUpgradeTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("backoffice_permission_upgrade")
            .withUsername("backoffice_test")
            .withPassword("backoffice_test");

    @Test
    void revogaSomenteConcessoesForaDoBo17SemAdicionarGrants() throws Exception {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion("403"))
                .load()
                .migrate();

        try (Connection connection = connection()) {
            assertThat(grantsDoPerfil(connection, "ADMINISTRADOR")).isGreaterThan(0);
            assertThat(grant(connection, "FINANCEIRO", "assinaturas.editar")).isEqualTo(1);
            assertThat(grant(connection, "OPERACOES", "empresas.visualizar")).isEqualTo(1);
            assertThat(grant(connection, "SUPORTE", "comunicacao.editar")).isEqualTo(1);
        }

        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .load()
                .migrate();

        try (Connection connection = connection()) {
            assertThat(scalarInt(connection, """
                    SELECT version::integer FROM public.flyway_schema_history
                    WHERE success ORDER BY installed_rank DESC LIMIT 1
                    """)).isEqualTo(404);
            assertThat(grantsDoPerfil(connection, "ADMINISTRADOR")).isZero();
            assertThat(grant(connection, "FINANCEIRO", "assinaturas.editar")).isZero();
            assertThat(grant(connection, "FINANCEIRO", "assinaturas.visualizar")).isEqualTo(1);
            assertThat(grant(connection, "FINANCEIRO", "financeiro.visualizar")).isEqualTo(1);
            assertThat(grant(connection, "OPERACOES", "empresas.visualizar")).isZero();
            assertThat(grant(connection, "OPERACOES", "monitoramento.visualizar")).isEqualTo(1);
            assertThat(grant(connection, "SUPORTE", "comunicacao.editar")).isZero();
            assertThat(grant(connection, "SUPORTE", "auditoria.visualizar")).isZero();
            assertThat(grant(connection, "SUPORTE", "usuarios.visualizar")).isZero();
            assertThat(grant(connection, "SUPORTE", "suporte.visualizar")).isEqualTo(1);
        }
    }

    private static Connection connection() throws Exception {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private static int grantsDoPerfil(Connection connection, String perfil) throws Exception {
        try (PreparedStatement query = connection.prepareStatement("""
                SELECT count(*)::integer
                FROM public.perfis_permissoes_backoffice vinculacao
                JOIN public.perfis_backoffice perfil ON perfil.id = vinculacao.perfil_id
                WHERE perfil.codigo = ?
                """)) {
            query.setString(1, perfil);
            try (ResultSet result = query.executeQuery()) {
                assertThat(result.next()).isTrue();
                return result.getInt(1);
            }
        }
    }

    private static int grant(Connection connection, String perfil, String permissao) throws Exception {
        try (PreparedStatement query = connection.prepareStatement("""
                SELECT count(*)::integer
                FROM public.perfis_permissoes_backoffice vinculacao
                JOIN public.perfis_backoffice perfil ON perfil.id = vinculacao.perfil_id
                JOIN public.permissoes_backoffice permissao ON permissao.id = vinculacao.permissao_id
                WHERE perfil.codigo = ? AND permissao.codigo = ?
                """)) {
            query.setString(1, perfil);
            query.setString(2, permissao);
            try (ResultSet result = query.executeQuery()) {
                assertThat(result.next()).isTrue();
                return result.getInt(1);
            }
        }
    }

    private static int scalarInt(Connection connection, String sql) throws Exception {
        try (PreparedStatement query = connection.prepareStatement(sql);
             ResultSet result = query.executeQuery()) {
            assertThat(result.next()).isTrue();
            return result.getInt(1);
        }
    }
}
