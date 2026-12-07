package com.neritech.saas.portalCliente;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class PortalForeignKeyIntegrityTest {

    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("portal_fk")
            .withUsername("portal_test")
            .withPassword("portal_test");

    @Test
    void publicResponseRejectsRevisionPairedWithAnotherProposal() throws Exception {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .load()
                .migrate();

        long empresaId;
        long propostaA;
        long propostaB;
        long revisaoA;
        long revisaoB;
        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            empresaId = returningId(statement, """
                    INSERT INTO public.empresa
                        (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal)
                    VALUES ('00000000000191', 'Oficina sintética', 'Oficina sintética QA', true, now(), false)
                    RETURNING id
                    """);
            long clienteA = cliente(statement, empresaId, "fk-a@example.invalid");
            long clienteB = cliente(statement, empresaId, "fk-b@example.invalid");
            long veiculoA = veiculo(statement, empresaId, clienteA, "QAX1A01");
            long veiculoB = veiculo(statement, empresaId, clienteB, "QAX1A02");
            propostaA = proposta(statement, empresaId, clienteA, veiculoA, "FK-PORTAL-A");
            propostaB = proposta(statement, empresaId, clienteB, veiculoB, "FK-PORTAL-B");
            revisaoA = revisao(statement, propostaA, empresaId);
            revisaoB = revisao(statement, propostaB, empresaId);

            inserirResposta(statement, revisaoB, propostaB, empresaId);

            try {
                inserirResposta(statement, revisaoA, propostaB, empresaId);
                throw new AssertionError("A chave composta aceitou uma revisão vinculada a outra proposta");
            } catch (SQLException exception) {
                assertThat(exception.getSQLState()).isEqualTo("23503");
                assertThat(exception.getMessage())
                        .contains("fk_propostas_orcamento_resposta_publica_revisao");
            }

            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer
                    FROM public.propostas_orcamento_respostas_publicas
                    WHERE revisao_id = %d AND proposta_id = %d
                    """.formatted(revisaoB, propostaB)))
                    .as("o vínculo válido usado como controle deve permanecer persistido")
                    .isEqualTo(1);
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer
                    FROM public.propostas_orcamento_respostas_publicas
                    WHERE revisao_id = %d AND proposta_id = %d
                    """.formatted(revisaoA, propostaB)))
                    .as("a combinação cruzada não deve persistir")
                    .isZero();
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer
                    FROM public.propostas_orcamento_respostas_publicas
                    WHERE empresa_id = %d
                    """.formatted(empresaId)))
                    .isEqualTo(1);
        }
    }

    private static long cliente(Statement statement, long empresaId, String email) throws Exception {
        return returningId(statement, """
                INSERT INTO public.cliente
                    (empresa_id, tipo_cliente, nome_completo, email, status, data_cadastro, versao)
                VALUES (%d, 'PESSOA_FISICA', 'Cliente sintético FK', '%s', 'ATIVO', now(), 0)
                RETURNING id
                """.formatted(empresaId, email));
    }

    private static long veiculo(Statement statement, long empresaId, long clienteId, String placa) throws Exception {
        return returningId(statement, """
                INSERT INTO public.veiculos
                    (empresa_id, cliente_id, placa, marca_informada, modelo_informado,
                     versao_informada, ano_fabricacao_informado, ano_modelo_informado,
                     quilometragem_atual, status, data_cadastro)
                VALUES (%d, %d, '%s', 'Marca sintética', 'Modelo sintético',
                        'Versão sintética', 2020, 2021, 12345, 'ATIVO', now())
                RETURNING id
                """.formatted(empresaId, clienteId, placa));
    }

    private static long proposta(Statement statement, long empresaId, long clienteId, long veiculoId,
                                 String numero) throws Exception {
        return returningId(statement, """
                INSERT INTO public.propostas_orcamento
                    (empresa_id, cliente_id, veiculo_id, numero_proposta, status,
                     total_servicos, total_pecas, total_desconto, valor_total, data_envio, revisao_atual)
                VALUES (%d, %d, %d, '%s', 'ENVIADO', 10, 0, 0, 10, now(), 1)
                RETURNING id
                """.formatted(empresaId, clienteId, veiculoId, numero));
    }

    private static long revisao(Statement statement, long propostaId, long empresaId) throws Exception {
        return returningId(statement, """
                INSERT INTO public.propostas_orcamento_revisoes
                    (proposta_id, empresa_id, numero_revisao, publicado_em, snapshot)
                VALUES (%d, %d, 1, now(), jsonb_build_object('numeroRevisao', 1))
                RETURNING id
                """.formatted(propostaId, empresaId));
    }

    private static void inserirResposta(Statement statement, long revisaoId, long propostaId,
                                        long empresaId) throws SQLException {
        statement.executeUpdate("""
                INSERT INTO public.propostas_orcamento_respostas_publicas
                    (revisao_id, proposta_id, empresa_id, autor_nome, resultado, payload)
                VALUES (%d, %d, %d, 'Cliente sintético FK', 'APROVADO', '{"itens": []}'::jsonb)
                """.formatted(revisaoId, propostaId, empresaId));
    }

    private static long returningId(Statement statement, String sql) throws Exception {
        try (ResultSet rows = statement.executeQuery(sql)) {
            if (!rows.next()) {
                throw new AssertionError("INSERT sintético não retornou id");
            }
            return rows.getLong(1);
        }
    }

    private static int scalarInt(Statement statement, String sql) throws Exception {
        try (ResultSet rows = statement.executeQuery(sql)) {
            if (!rows.next()) {
                throw new AssertionError("Consulta sintética não retornou resultado");
            }
            return rows.getInt(1);
        }
    }

    private static Connection connection() throws Exception {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }
}
