package com.neritech.saas.portalCliente.orcamento;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class PortalOrcamentoService {
    private static final int TAMANHO_MAXIMO = 50;
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public PortalOrcamentoService(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public PortalOrcamentosPaginaResposta listar(PortalEscopo escopo, int page, int size, String status, String busca) {
        if (page < 0 || size < 1 || size > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parâmetros de paginação inválidos.");
        }
        String filtroStatus = status == null || status.isBlank() ? "" : status.trim().toUpperCase(java.util.Locale.ROOT);
        if (!filtroStatus.isEmpty() && !List.of("AGUARDANDO", "APROVADO", "PARCIALMENTE_APROVADO", "RECUSADO",
                "EXPIRADO", "CANCELADO", "CONVERTIDO_OS", "EM_REVISAO").contains(filtroStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O status informado não é válido.");
        }
        String termo = busca == null || busca.isBlank() ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca excede 100 caracteres.");
        long offset;
        try {
            offset = Math.multiplyExact((long) page, size);
        } catch (ArithmeticException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página fora do limite permitido.");
        }
        long total = jdbc.queryForObject(sqlBaseResumo("COUNT(*)") + sqlFiltros(), Long.class,
                escopo.empresaId(), escopo.clienteId(), filtroStatus, filtroStatus, termo, termo);
        List<PortalOrcamentoResumoResposta> items = jdbc.query(sqlBaseResumo(colunasResumo()) + sqlFiltros() + """
                ORDER BY r.publicado_em DESC, p.id DESC
                LIMIT ? OFFSET ?
                """, (rs, row) -> mapearResumo(rs), escopo.empresaId(), escopo.clienteId(),
                filtroStatus, filtroStatus, termo, termo, size, offset);
        return new PortalOrcamentosPaginaResposta(items, page, size, total);
    }

    @Transactional(readOnly = true)
    public PortalOrcamentoDetalheResposta obter(PortalEscopo escopo, long id) {
        PortalOrcamentoResumoResposta resumo = jdbc.query(sqlBaseResumo(colunasResumo()) + " AND p.id = ?",
                (rs, row) -> mapearResumo(rs), escopo.empresaId(), escopo.clienteId(), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Orçamento não encontrado neste vínculo."));
        List<PortalOrcamentoDetalheResposta.Item> itens = jdbc.query("""
                SELECT (snap.item->>'id') AS id, snap.item->>'itemPaiId' AS item_pai_id,
                       snap.item->>'tipo' AS tipo, snap.item->>'descricao' AS descricao,
                       (snap.item->>'quantidade')::numeric AS quantidade,
                       (snap.item->>'valorUnitario')::numeric AS valor_unitario,
                       (snap.item->>'descontoPercentual')::numeric AS desconto_percentual,
                       (snap.item->>'descontoValor')::numeric AS desconto_valor,
                       (snap.item->>'valorTotal')::numeric AS valor_total,
                       NULLIF(snap.item->>'tempoPrevistoMinutos', '')::integer AS tempo_previsto_minutos,
                       COALESCE(CASE di.item->>'decisao' WHEN 'APROVAR' THEN 'APROVADO' WHEN 'RECUSAR' THEN 'REJEITADO' END,
                                CASE li.item->>'aprovado' WHEN 'true' THEN 'APROVADO' WHEN 'false' THEN 'REJEITADO' END,
                                i.resposta_cliente, 'PENDENTE') AS resposta,
                       COALESCE(di.item->>'motivoRecusa', li.item->>'motivo', i.motivo_rejeicao) AS motivo_recusa
                FROM public.propostas_orcamento p
                JOIN public.propostas_orcamento_revisoes r
                  ON r.proposta_id = p.id AND r.numero_revisao = p.revisao_atual
                CROSS JOIN LATERAL jsonb_array_elements(r.snapshot->'itens') AS snap(item)
                LEFT JOIN public.itens_proposta_orcamento i
                  ON i.id::text = snap.item->>'id' AND i.proposta_id = p.id
                LEFT JOIN public.propostas_orcamento_decisoes_portal d ON d.revisao_id = r.id
                LEFT JOIN public.propostas_orcamento_respostas_publicas l ON l.revisao_id = r.id
                LEFT JOIN LATERAL (
                    SELECT x.item
                    FROM jsonb_array_elements(COALESCE(d.payload->'itens', '[]'::jsonb)) AS x(item)
                    WHERE x.item->>'itemId' = snap.item->>'id'
                    LIMIT 1
                ) di ON TRUE
                LEFT JOIN LATERAL (
                    SELECT x.item
                    FROM jsonb_array_elements(COALESCE(l.payload->'itens', '[]'::jsonb)) AS x(item)
                    WHERE x.item->>'itemId' = snap.item->>'id'
                    LIMIT 1
                ) li ON TRUE
                WHERE p.id = ? AND p.empresa_id = ? AND p.cliente_id = ?
                  AND p.status <> 'RASCUNHO'
                ORDER BY (snap.item->>'ordem')::integer, (snap.item->>'id')::bigint
                """, (rs, row) -> new PortalOrcamentoDetalheResposta.Item(
                rs.getString("id"), rs.getString("item_pai_id"), rs.getString("tipo"),
                rs.getString("descricao"), rs.getBigDecimal("quantidade"), rs.getBigDecimal("valor_unitario"),
                rs.getBigDecimal("desconto_percentual"), rs.getBigDecimal("desconto_valor"),
                rs.getBigDecimal("valor_total"), (Integer) rs.getObject("tempo_previsto_minutos"),
                rs.getString("resposta"), rs.getString("motivo_recusa")),
                id, escopo.empresaId(), escopo.clienteId());
        return new PortalOrcamentoDetalheResposta(resumo, itens);
    }

    @Transactional
    public PortalDecisaoOrcamentoResposta decidir(PortalEscopo escopo, PortalPrincipal principal, long propostaId,
                                                   String chaveIdempotencia, PortalDecisaoOrcamentoRequest request) {
        if (chaveIdempotencia == null || !chaveIdempotencia.matches("[A-Za-z0-9._:-]{8,80}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma chave de idempotência válida.");
        }
        String payloadJson = serializarPayload(request);
        String payloadHash = sha256(payloadJson);
        List<PropostaLinha> linhas = jdbc.query("""
                SELECT p.id, p.status, p.revisao_atual, p.token_expira_em, p.ordem_servico_id,
                       r.id AS revisao_id, r.snapshot::text AS snapshot
                FROM public.propostas_orcamento p
                JOIN public.propostas_orcamento_revisoes r
                  ON r.proposta_id = p.id AND r.numero_revisao = p.revisao_atual
                WHERE p.id = ? AND p.empresa_id = ? AND p.cliente_id = ?
                FOR UPDATE OF p
                """, (rs, row) -> new PropostaLinha(rs.getLong("id"), rs.getString("status"),
                rs.getInt("revisao_atual"), rs.getTimestamp("token_expira_em"),
                (Long) rs.getObject("ordem_servico_id"), rs.getLong("revisao_id"), rs.getString("snapshot")),
                propostaId, escopo.empresaId(), escopo.clienteId());
        PropostaLinha proposta = linhas.stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Orçamento não encontrado neste vínculo."));

        List<DecisaoPersistida> existentes = jdbc.query("""
                SELECT recibo::text, r.snapshot->>'numero' AS numero, r.numero_revisao,
                       d.resultado, d.decidido_em, d.autor_nome, d.autor_email,
                       d.chave_idempotencia, d.payload_sha256, d.conta_portal_id, d.vinculo_id
                FROM public.propostas_orcamento_decisoes_portal d
                JOIN public.propostas_orcamento_revisoes r ON r.id = d.revisao_id
                WHERE d.revisao_id = ?
                """, (rs, row) -> new DecisaoPersistida(rs.getString("recibo"), rs.getString("numero"),
                rs.getInt("numero_revisao"), rs.getString("resultado"), rs.getTimestamp("decidido_em").toInstant(),
                rs.getString("autor_nome"), rs.getString("autor_email"), rs.getString("chave_idempotencia"),
                rs.getString("payload_sha256"), rs.getLong("conta_portal_id"), rs.getLong("vinculo_id")), proposta.revisaoId());
        if (!existentes.isEmpty()) {
            DecisaoPersistida existente = existentes.getFirst();
            if (existente.chave().equals(chaveIdempotencia) && existente.payloadHash().equals(payloadHash)
                    && existente.contaId() == principal.contaId() && existente.vinculoId() == escopo.vinculoId()) {
                return resposta(existente, true);
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Esta revisão já recebeu uma decisão diferente ou com outra chave de idempotência.");
        }
        if (request.numeroRevisao() != proposta.numeroRevisao()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A revisão informada não é a revisão atual.");
        }
        if (!"ENVIADO".equals(proposta.status()) || proposta.ordemServicoId() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este orçamento não está aguardando uma decisão.");
        }
        if (proposta.expiraEm() == null || !proposta.expiraEm().toLocalDateTime().isAfter(java.time.LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "O prazo deste orçamento terminou.");
        }

        Map<Long, ItemSnapshot> itensSnapshot = lerItensSnapshot(proposta.snapshot());
        Map<Long, PortalDecisaoOrcamentoRequest.Item> decisaoPorItem = new HashMap<>();
        for (var item : request.itens()) {
            if (decisaoPorItem.putIfAbsent(item.itemId(), item) != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A lista contém um item repetido.");
            }
        }
        if (decisaoPorItem.size() != itensSnapshot.size() || !decisaoPorItem.keySet().equals(itensSnapshot.keySet())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A decisão precisa incluir uma única resposta para cada item desta revisão.");
        }
        for (var entry : itensSnapshot.entrySet()) {
            ItemSnapshot item = entry.getValue();
            PortalDecisaoOrcamentoRequest.Item decisao = decisaoPorItem.get(entry.getKey());
            if ("APROVAR".equals(decisao.decisao()) && item.itemPaiId() != null) {
                var decisaoPai = decisaoPorItem.get(item.itemPaiId());
                if (decisaoPai == null || !"APROVAR".equals(decisaoPai.decisao())) {
                    throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                            "Uma peça só pode ser aprovada quando o serviço associado também for aprovado.");
                }
            }
        }
        long aprovados = request.itens().stream().filter(i -> "APROVAR".equals(i.decisao())).count();
        String resultado = aprovados == 0 ? "REJEITADO"
                : aprovados == request.itens().size() ? "APROVADO" : "PARCIALMENTE_APROVADO";
        List<Map<String, Object>> payloadItens = new ArrayList<>();
        request.itens().stream().sorted(Comparator.comparing(PortalDecisaoOrcamentoRequest.Item::itemId)).forEach(item -> {
            Map<String, Object> registro = new LinkedHashMap<>();
            registro.put("itemId", Long.toString(item.itemId()));
            registro.put("decisao", item.decisao());
            registro.put("motivoRecusa", "RECUSAR".equals(item.decisao()) ? normalizarMotivo(item.motivoRecusa()) : null);
            payloadItens.add(registro);
            int alteradas = jdbc.update("""
                    UPDATE public.itens_proposta_orcamento
                    SET resposta_cliente = ?, motivo_rejeicao = ?
                    WHERE proposta_id = ? AND id = ?
                    """, "APROVAR".equals(item.decisao()) ? "APROVADO" : "REJEITADO",
                    "RECUSAR".equals(item.decisao()) ? normalizarMotivo(item.motivoRecusa()) : null,
                    propostaId, item.itemId());
            if (alteradas != 1) throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Os itens do orçamento mudaram após a publicação.");
        });
        String statusProposta = aprovados == 0 ? "REJEITADO" : "APROVADO";
        var autor = jdbc.query("SELECT nome, email_normalizado FROM public.contas_portal WHERE id = ? AND estado = 'ATIVA'",
                (rs, row) -> new Autor(rs.getString("nome"), rs.getString("email_normalizado")), principal.contaId())
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "A conta Portal não está ativa."));
        jdbc.update("""
                UPDATE public.propostas_orcamento
                SET status = ?, data_resposta = CURRENT_TIMESTAMP, aprovado_por_cliente = ?,
                    documento_cliente = NULL, ip_resposta = NULL
                WHERE id = ? AND empresa_id = ? AND cliente_id = ? AND status = 'ENVIADO'
                """, statusProposta, autor.nome(), propostaId, escopo.empresaId(), escopo.clienteId());
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("numeroRevisao", request.numeroRevisao());
        payload.put("itens", payloadItens);
        final String json;
        try {
            json = objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível registrar a decisão do orçamento.", e);
        }
        UUID recibo = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO public.propostas_orcamento_decisoes_portal
                    (revisao_id, proposta_id, empresa_id, conta_portal_id, vinculo_id, sessao_portal_id,
                     autor_nome, autor_email, chave_idempotencia, payload_sha256, resultado, payload, recibo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?)
                """, proposta.revisaoId(), propostaId, escopo.empresaId(), principal.contaId(), escopo.vinculoId(),
                principal.sessaoId(), autor.nome(), autor.email(), chaveIdempotencia, payloadHash, resultado, json, recibo);
        DecisaoPersistida criada = jdbc.query("""
                SELECT d.recibo::text, r.snapshot->>'numero' AS numero, r.numero_revisao,
                       d.resultado, d.decidido_em, d.autor_nome, d.autor_email,
                       d.chave_idempotencia, d.payload_sha256, d.conta_portal_id, d.vinculo_id
                FROM public.propostas_orcamento_decisoes_portal d
                JOIN public.propostas_orcamento_revisoes r ON r.id = d.revisao_id
                WHERE d.recibo = ?
                """, (rs, row) -> new DecisaoPersistida(rs.getString("recibo"), rs.getString("numero"),
                rs.getInt("numero_revisao"), rs.getString("resultado"), rs.getTimestamp("decidido_em").toInstant(),
                rs.getString("autor_nome"), rs.getString("autor_email"), rs.getString("chave_idempotencia"),
                rs.getString("payload_sha256"), rs.getLong("conta_portal_id"), rs.getLong("vinculo_id")), recibo).getFirst();
        return resposta(criada, false);
    }

    private String sqlBaseResumo(String select) {
        return """
                SELECT %s
                FROM public.propostas_orcamento p
                JOIN public.propostas_orcamento_revisoes r
                  ON r.proposta_id = p.id AND r.numero_revisao = p.revisao_atual
                JOIN public.empresa e ON e.id = p.empresa_id
                JOIN public.cliente c ON c.id = p.cliente_id AND c.empresa_id = p.empresa_id
                JOIN public.veiculos v ON v.id = p.veiculo_id AND v.empresa_id = p.empresa_id AND v.cliente_id = p.cliente_id
                LEFT JOIN public.propostas_orcamento_decisoes_portal d ON d.revisao_id = r.id
                LEFT JOIN public.propostas_orcamento_respostas_publicas l ON l.revisao_id = r.id
                WHERE p.empresa_id = ? AND p.cliente_id = ? AND p.status <> 'RASCUNHO'
                """.formatted(select);
    }

    private String sqlFiltros() {
        return """
                AND (? = '' OR %s = ?)
                AND (? = '' OR lower(CONCAT_WS(' ', r.snapshot->>'numero', r.snapshot->>'veiculo',
                    r.snapshot->>'placa', r.snapshot->>'problemaRelatado')) LIKE '%' || lower(?) || '%')
                """.replace("%s", expressaoStatus());
    }

    private String expressaoStatus() {
        return """
                CASE
                  WHEN p.ordem_servico_id IS NOT NULL THEN 'CONVERTIDO_OS'
                  WHEN p.status = 'EM_REVISAO' THEN 'EM_REVISAO'
                  WHEN COALESCE(d.resultado, l.resultado) = 'REJEITADO' THEN 'RECUSADO'
                  WHEN COALESCE(d.resultado, l.resultado) IS NOT NULL THEN COALESCE(d.resultado, l.resultado)
                  WHEN p.status = 'ENVIADO' AND r.expira_em IS NOT NULL AND r.expira_em <= CURRENT_TIMESTAMP THEN 'EXPIRADO'
                  WHEN p.status = 'APROVADO' AND EXISTS (SELECT 1 FROM public.itens_proposta_orcamento i WHERE i.proposta_id=p.id AND i.resposta_cliente='REJEITADO') THEN 'PARCIALMENTE_APROVADO'
                  WHEN p.status = 'APROVADO' THEN 'APROVADO'
                  WHEN p.status = 'REJEITADO' THEN 'RECUSADO'
                  WHEN p.status = 'CANCELADO' THEN 'CANCELADO'
                  ELSE 'AGUARDANDO'
                END
                """;
    }

    private String colunasResumo() {
        return """
                p.id::text AS id, r.snapshot->>'numero' AS numero, r.numero_revisao,
                COALESCE(r.snapshot->>'oficina', 'Oficina') AS oficina,
                NULLIF(r.snapshot->>'placa', '') AS placa, r.snapshot->>'veiculo' AS veiculo,
                r.snapshot->>'problemaRelatado' AS problema_relatado,
                r.snapshot->>'condicoesPagamento' AS condicoes_pagamento,
                CASE
                  WHEN p.ordem_servico_id IS NOT NULL THEN 'CONVERTIDO_OS'
                  WHEN p.status = 'EM_REVISAO' THEN 'EM_REVISAO'
                  WHEN COALESCE(d.resultado, l.resultado) = 'REJEITADO' THEN 'RECUSADO'
                  WHEN COALESCE(d.resultado, l.resultado) IS NOT NULL THEN COALESCE(d.resultado, l.resultado)
                  WHEN p.status = 'ENVIADO' AND r.expira_em IS NOT NULL AND r.expira_em <= CURRENT_TIMESTAMP THEN 'EXPIRADO'
                  WHEN p.status = 'APROVADO' AND EXISTS (SELECT 1 FROM public.itens_proposta_orcamento i WHERE i.proposta_id=p.id AND i.resposta_cliente='REJEITADO') THEN 'PARCIALMENTE_APROVADO'
                  WHEN p.status = 'APROVADO' THEN 'APROVADO'
                  WHEN p.status = 'REJEITADO' THEN 'RECUSADO'
                  WHEN p.status = 'CANCELADO' THEN 'CANCELADO'
                  ELSE 'AGUARDANDO'
                END AS status,
                (r.snapshot->>'totalServicos')::numeric AS total_servicos,
                (r.snapshot->>'totalPecas')::numeric AS total_pecas,
                (r.snapshot->>'totalDesconto')::numeric AS total_desconto,
                (r.snapshot->>'valorTotal')::numeric AS valor_total,
                r.publicado_em AS data_envio, r.expira_em AS token_expira_em,
                p.ordem_servico_id::text AS ordem_servico_id
                """;
    }

    private PortalOrcamentoResumoResposta mapearResumo(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalOrcamentoResumoResposta(rs.getString("id"), rs.getString("numero"),
                rs.getInt("numero_revisao"), rs.getString("oficina"), rs.getString("placa"),
                rs.getString("veiculo"), rs.getString("problema_relatado"), rs.getString("condicoes_pagamento"), rs.getString("status"),
                rs.getBigDecimal("total_servicos"), rs.getBigDecimal("total_pecas"), rs.getBigDecimal("total_desconto"),
                rs.getBigDecimal("valor_total"), rs.getTimestamp("data_envio") == null ? null
                : rs.getTimestamp("data_envio").toLocalDateTime(), rs.getTimestamp("token_expira_em") == null ? null
                : rs.getTimestamp("token_expira_em").toLocalDateTime(), rs.getString("ordem_servico_id"));
    }

    private String serializarPayload(PortalDecisaoOrcamentoRequest request) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("numeroRevisao", request.numeroRevisao());
        payload.put("itens", request.itens().stream().sorted(Comparator.comparing(PortalDecisaoOrcamentoRequest.Item::itemId))
                .map(item -> Map.of("itemId", item.itemId().toString(), "decisao", item.decisao(),
                        "motivoRecusa", java.util.Objects.toString(normalizarMotivo(item.motivoRecusa()), "")))
                .toList());
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível normalizar a decisão do orçamento.", e);
        }
    }

    private Map<Long, ItemSnapshot> lerItensSnapshot(String snapshotJson) {
        try {
            JsonNode root = objectMapper.readTree(snapshotJson);
            JsonNode itens = root.path("itens");
            Map<Long, ItemSnapshot> resultado = new HashMap<>();
            for (JsonNode item : itens) {
                long id = Long.parseLong(item.path("id").asText());
                JsonNode pai = item.get("itemPaiId");
                Long itemPaiId = pai == null || pai.isNull() ? null : Long.parseLong(pai.asText());
                resultado.put(id, new ItemSnapshot(item.path("tipo").asText(), itemPaiId));
            }
            if (!itens.isArray() || resultado.size() != itens.size() || resultado.isEmpty()) {
                throw new IllegalStateException("A revisão publicada do orçamento não possui itens íntegros.");
            }
            return resultado;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não foi possível validar a revisão publicada.");
        }
    }

    private String normalizarMotivo(String motivo) {
        return motivo == null || motivo.isBlank() ? null : motivo.trim();
    }

    private String sha256(String texto) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(texto.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 não está disponível.", e);
        }
    }

    private PortalDecisaoOrcamentoResposta resposta(DecisaoPersistida d, boolean repetida) {
        return new PortalDecisaoOrcamentoResposta(d.recibo(), d.numero(), d.numeroRevisao(), d.resultado(),
                d.decididoEm(), d.autorNome(), d.autorEmail(), repetida);
    }

    private record PropostaLinha(long id, String status, int numeroRevisao, Timestamp expiraEm,
                                 Long ordemServicoId, long revisaoId, String snapshot) {}
    private record ItemSnapshot(String tipo, Long itemPaiId) {}
    private record Autor(String nome, String email) {}
    private record DecisaoPersistida(String recibo, String numero, int numeroRevisao, String resultado,
                                     Instant decididoEm, String autorNome, String autorEmail,
                                     String chave, String payloadHash, long contaId, long vinculoId) {}
}
