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
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class PortalMigrationUpgradeTest {

    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("portal_upgrade")
            .withUsername("portal_test")
            .withPassword("portal_test");

    @Test
    void upgradeFromV389BackfillsLegacyDecisionsAndPreservesSourceRows() throws Exception {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion("389"))
                .load()
                .migrate();

        long empresaId;
        long clienteId;
        long veiculoId;
        Map<String, Long> proposals = new LinkedHashMap<>();
        Map<String, Long> firstItems = new LinkedHashMap<>();
        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            assertThat(scalarInt(statement, "SELECT version::integer FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"))
                    .isEqualTo(389);

            empresaId = returningId(statement, """
                    INSERT INTO public.empresa
                        (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal)
                    VALUES ('00000000000191', 'Oficina sintética', 'Oficina sintética QA', true, now(), false)
                    RETURNING id
                    """);
            clienteId = returningId(statement, """
                    INSERT INTO public.cliente
                        (empresa_id, tipo_cliente, nome_completo, email, status, data_cadastro, versao)
                    VALUES (%d, 'PESSOA_FISICA', 'Cliente legado QA', 'portal-upgrade@example.invalid',
                            'ATIVO', now(), 0)
                    RETURNING id
                    """.formatted(empresaId));
            veiculoId = returningId(statement, """
                    INSERT INTO public.veiculos
                        (empresa_id, cliente_id, placa, marca_informada, modelo_informado,
                         versao_informada, ano_fabricacao_informado, ano_modelo_informado,
                         quilometragem_atual, status, data_cadastro)
                    VALUES (%d, %d, 'QAX1A01', 'Marca sintética', 'Modelo sintético',
                            'Versão sintética', 2020, 2021, 12345, 'ATIVO', now())
                    RETURNING id
                    """.formatted(empresaId, clienteId));

            proposals.put("approved", insertProposal(statement, empresaId, clienteId, veiculoId,
                    "LEGACY-APPROVED", "APROVADO", 1, true));
            proposals.put("rejected", insertProposal(statement, empresaId, clienteId, veiculoId,
                    "LEGACY-REJECTED", "REJEITADO", 1, true));
            proposals.put("partial", insertProposal(statement, empresaId, clienteId, veiculoId,
                    "LEGACY-PARTIAL", "APROVADO", 1, true));
            proposals.put("sent", insertProposal(statement, empresaId, clienteId, veiculoId,
                    "LEGACY-SENT", "ENVIADO", 1, false));
            proposals.put("draft", insertProposal(statement, empresaId, clienteId, veiculoId,
                    "LEGACY-DRAFT", "RASCUNHO", 0, false));

            for (Map.Entry<String, Long> proposal : proposals.entrySet()) {
                if (!proposal.getKey().equals("draft")) {
                    insertRevision(statement, proposal.getValue(), empresaId);
                }
            }

            firstItems.put("approved", insertItem(statement, proposals.get("approved"), 1, "APROVADO", null));
            insertItem(statement, proposals.get("approved"), 2, "APROVADO", null);
            firstItems.put("rejected", insertItem(statement, proposals.get("rejected"), 1, "REJEITADO", "Peça incompatível"));
            firstItems.put("partial-approved", insertItem(statement, proposals.get("partial"), 1, "APROVADO", null));
            insertItem(statement, proposals.get("partial"), 2, "REJEITADO", "Serviço não autorizado");
            insertItem(statement, proposals.get("sent"), 1, "PENDENTE", null);
            insertItem(statement, proposals.get("draft"), 1, "PENDENTE", null);
        }

        Map<Long, SourceState> sourceBefore = new LinkedHashMap<>();
        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            for (long proposalId : proposals.values()) {
                sourceBefore.put(proposalId, readSourceState(statement, proposalId));
            }
        }

        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion("390"))
                .load()
                .migrate();

        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            assertThat(scalarInt(statement, "SELECT version::integer FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"))
                    .isEqualTo(390);
            assertThat(scalarInt(statement, "SELECT count(*)::integer FROM public.propostas_orcamento_respostas_publicas"))
                    .isEqualTo(3);

            assertResponse(statement, proposals.get("approved"), "APROVADO", "Cliente legado aprovado",
                    firstItems.get("approved"), "true", null, 2);
            assertResponse(statement, proposals.get("rejected"), "REJEITADO", "Cliente legado rejeitado",
                    firstItems.get("rejected"), "false", "Peça incompatível", 1);
            assertResponse(statement, proposals.get("partial"), "PARCIALMENTE_APROVADO", "Cliente legado aprovado",
                    firstItems.get("partial-approved"), "true", null, 2);

            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer
                    FROM public.propostas_orcamento_respostas_publicas r
                    WHERE r.proposta_id IN (%d, %d)
                    """.formatted(proposals.get("sent"), proposals.get("draft"))))
                    .as("rascunhos e propostas ainda sem decisão não devem gerar recibo público")
                    .isZero();

            for (long proposalId : proposals.values()) {
                assertThat(readSourceState(statement, proposalId))
                        .as("a V390 deve preservar status/revisão e os itens originais da proposta %s", proposalId)
                        .isEqualTo(sourceBefore.get(proposalId));
            }
            assertThat(scalarInt(statement, """
                    SELECT count(*)::integer
                    FROM public.propostas_orcamento_respostas_publicas
                    WHERE empresa_id = %d
                    """.formatted(empresaId)))
                    .as("todas as respostas sintéticas permanecem no tenant de origem")
                    .isEqualTo(3);
        }
    }

    private static long insertProposal(Statement statement, long empresaId, long clienteId, long veiculoId,
                                      String numero, String status, int revisao, boolean responded) throws Exception {
        String dataResposta = responded ? "now()" : "NULL";
        String autor = !responded ? "NULL"
                : status.equals("REJEITADO") ? "'Cliente legado rejeitado'" : "'Cliente legado aprovado'";
        String documento = responded ? "'12345678900'" : "NULL";
        String ip = responded ? "'192.0.2.10'" : "NULL";
        return returningId(statement, """
                INSERT INTO public.propostas_orcamento
                    (empresa_id, cliente_id, veiculo_id, numero_proposta, status, problema_relatado,
                     total_servicos, total_pecas, total_desconto, valor_total, data_envio, data_resposta,
                     aprovado_por_cliente, documento_cliente, ip_resposta, revisao_atual)
                VALUES (%d, %d, %d, '%s', '%s', 'Registro sintético legado', 100, 0, 0, 100,
                        now(), %s, %s, %s, %s, %d)
                RETURNING id
                """.formatted(empresaId, clienteId, veiculoId, numero, status,
                dataResposta, autor, documento, ip, revisao));
    }

    private static void insertRevision(Statement statement, long propostaId, long empresaId) throws Exception {
        statement.executeUpdate("""
                INSERT INTO public.propostas_orcamento_revisoes
                    (proposta_id, empresa_id, numero_revisao, publicado_em, snapshot)
                VALUES (%d, %d, 1, now(), jsonb_build_object('numeroRevisao', 1))
                """.formatted(propostaId, empresaId));
    }

    private static long insertItem(Statement statement, long propostaId, int ordem, String resposta,
                                   String motivo) throws Exception {
        String motivoSql = motivo == null ? "NULL" : "'" + motivo.replace("'", "''") + "'";
        return returningId(statement, """
                INSERT INTO public.itens_proposta_orcamento
                    (proposta_id, tipo_item, descricao, quantidade, valor_unitario,
                     desconto_percentual, desconto_valor, valor_final, temporario,
                     resposta_cliente, motivo_rejeicao, ordem)
                VALUES (%d, 'SERVICO', 'Item sintético %d', 1, 100, 0, 0, 100, true,
                        '%s', %s, %d)
                RETURNING id
                """.formatted(propostaId, ordem, resposta, motivoSql, ordem));
    }

    private static void assertResponse(Statement statement, long proposalId, String expectedResult,
                                       String expectedAuthor, long firstItemId, String firstApproved,
                                       String firstReason, int expectedItemCount) throws Exception {
        try (ResultSet rows = statement.executeQuery("""
                SELECT resultado, autor_nome, autor_documento, ip_resposta,
                       jsonb_array_length(payload -> 'itens') AS item_count,
                       payload -> 'itens' -> 0 ->> 'itemId' AS first_item_id,
                       payload -> 'itens' -> 0 ->> 'aprovado' AS first_approved,
                       payload -> 'itens' -> 0 ->> 'motivo' AS first_reason
                FROM public.propostas_orcamento_respostas_publicas
                WHERE proposta_id = %d
                """.formatted(proposalId))) {
            assertThat(rows.next()).as("deve existir a resposta pública migrada da proposta %s", proposalId).isTrue();
            assertThat(rows.getString("resultado")).isEqualTo(expectedResult);
            assertThat(rows.getString("autor_nome")).isEqualTo(expectedAuthor);
            assertThat(rows.getString("autor_documento")).isEqualTo("12345678900");
            assertThat(rows.getString("ip_resposta")).isEqualTo("192.0.2.10");
            assertThat(rows.getInt("item_count")).isEqualTo(expectedItemCount);
            assertThat(rows.getString("first_item_id")).isEqualTo(Long.toString(firstItemId));
            assertThat(rows.getString("first_approved")).isEqualTo(firstApproved);
            assertThat(rows.getString("first_reason")).isEqualTo(firstReason);
            assertThat(rows.next()).as("a revisão só pode gerar uma resposta pública").isFalse();
        }
    }

    private static SourceState readSourceState(Statement statement, long proposalId) throws Exception {
        try (ResultSet rows = statement.executeQuery("""
                SELECT p.status, p.revisao_atual,
                       count(i.id)::integer AS item_count,
                       count(i.id) FILTER (WHERE i.resposta_cliente = 'APROVADO')::integer AS approved_count,
                       count(i.id) FILTER (WHERE i.resposta_cliente = 'REJEITADO')::integer AS rejected_count,
                       count(i.id) FILTER (WHERE i.resposta_cliente = 'PENDENTE')::integer AS pending_count
                FROM public.propostas_orcamento p
                LEFT JOIN public.itens_proposta_orcamento i ON i.proposta_id = p.id
                WHERE p.id = %d
                GROUP BY p.id
                """.formatted(proposalId))) {
            if (!rows.next()) {
                throw new AssertionError("Proposta sintética não encontrada: " + proposalId);
            }
            return new SourceState(rows.getString("status"), rows.getInt("revisao_atual"),
                    rows.getInt("item_count"), rows.getInt("approved_count"),
                    rows.getInt("rejected_count"), rows.getInt("pending_count"));
        }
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

    private record SourceState(String status, int revision, int itemCount, int approvedCount,
                               int rejectedCount, int pendingCount) { }
}
