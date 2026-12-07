package com.neritech.saas.portalCliente.orcamento;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PortalOrcamentoService {
    private static final int TAMANHO_MAXIMO = 50;
    private final JdbcTemplate jdbc;

    public PortalOrcamentoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PortalOrcamentosPaginaResposta listar(PortalEscopo escopo, int page, int size) {
        if (page < 0 || size < 1 || size > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parâmetros de paginação inválidos.");
        }
        long offset;
        try {
            offset = Math.multiplyExact((long) page, size);
        } catch (ArithmeticException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página fora do limite permitido.");
        }

        long total = jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM public.propostas_orcamento p
                WHERE p.empresa_id = ? AND p.cliente_id = ? AND p.status <> 'RASCUNHO'
                """, Long.class, escopo.empresaId(), escopo.clienteId());
        List<PortalOrcamentoResumoResposta> items = jdbc.query(sqlResumo() + """
                ORDER BY p.data_envio DESC NULLS LAST, p.id DESC
                LIMIT ? OFFSET ?
                """, (rs, row) -> mapearResumo(rs), escopo.empresaId(), escopo.clienteId(), size, offset);
        return new PortalOrcamentosPaginaResposta(items, page, size, total);
    }

    @Transactional(readOnly = true)
    public PortalOrcamentoDetalheResposta obter(PortalEscopo escopo, long id) {
        PortalOrcamentoResumoResposta resumo = jdbc.query(sqlResumo() + " AND p.id = ?",
                (rs, row) -> mapearResumo(rs), escopo.empresaId(), escopo.clienteId(), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Orçamento não encontrado neste vínculo."));
        List<PortalOrcamentoDetalheResposta.Item> itens = jdbc.query("""
                SELECT i.id::text AS id, i.item_pai_id::text AS item_pai_id,
                       i.tipo_item, i.descricao, i.quantidade, i.valor_unitario,
                       i.desconto_percentual, i.desconto_valor, i.valor_final,
                       i.tempo_previsto_minutos, i.resposta_cliente, i.motivo_rejeicao
                FROM public.itens_proposta_orcamento i
                JOIN public.propostas_orcamento p ON p.id = i.proposta_id
                WHERE p.id = ? AND p.empresa_id = ? AND p.cliente_id = ? AND p.status <> 'RASCUNHO'
                ORDER BY i.ordem, i.id
                """, (rs, row) -> new PortalOrcamentoDetalheResposta.Item(
                rs.getString("id"), rs.getString("item_pai_id"), rs.getString("tipo_item"),
                rs.getString("descricao"), rs.getBigDecimal("quantidade"), rs.getBigDecimal("valor_unitario"),
                rs.getBigDecimal("desconto_percentual"), rs.getBigDecimal("desconto_valor"),
                rs.getBigDecimal("valor_final"), (Integer) rs.getObject("tempo_previsto_minutos"),
                rs.getString("resposta_cliente"), rs.getString("motivo_rejeicao")),
                id, escopo.empresaId(), escopo.clienteId());
        return new PortalOrcamentoDetalheResposta(resumo, itens);
    }

    private String sqlResumo() {
        return """
                SELECT p.id::text AS id, p.numero_proposta AS numero,
                       COALESCE(NULLIF(BTRIM(e.nome_fantasia), ''), NULLIF(BTRIM(e.razao_social), ''), 'Oficina') AS oficina,
                       NULLIF(BTRIM(v.placa), '') AS placa,
                       COALESCE(NULLIF(BTRIM(v.marca_informada), ''), NULLIF(BTRIM(m.nome), ''), '') AS marca,
                       COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), NULLIF(BTRIM(md.nome), ''), '') AS modelo,
                       NULLIF(BTRIM(v.versao_informada), '') AS versao,
                       p.problema_relatado,
                       CASE
                         WHEN p.ordem_servico_id IS NOT NULL THEN 'CONVERTIDO_OS'
                         WHEN p.status = 'ENVIADO' AND p.token_expira_em IS NOT NULL AND p.token_expira_em <= CURRENT_TIMESTAMP THEN 'EXPIRADO'
                         WHEN p.status = 'APROVADO' AND EXISTS (SELECT 1 FROM public.itens_proposta_orcamento i WHERE i.proposta_id=p.id AND i.resposta_cliente='REJEITADO') THEN 'PARCIALMENTE_APROVADO'
                         WHEN p.status = 'APROVADO' THEN 'APROVADO'
                         WHEN p.status = 'REJEITADO' THEN 'RECUSADO'
                         WHEN p.status = 'CANCELADO' THEN 'CANCELADO'
                         ELSE 'AGUARDANDO'
                       END AS status,
                       p.total_servicos, p.total_pecas, p.total_desconto, p.valor_total,
                       p.data_envio, p.token_expira_em, p.ordem_servico_id::text AS ordem_servico_id
                FROM public.propostas_orcamento p
                JOIN public.empresa e ON e.id = p.empresa_id
                JOIN public.cliente c ON c.id = p.cliente_id AND c.empresa_id = p.empresa_id
                JOIN public.veiculos v ON v.id = p.veiculo_id AND v.empresa_id = p.empresa_id AND v.cliente_id = p.cliente_id
                LEFT JOIN public.marcas_veiculos m ON m.id = v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id = v.modelo_id
                WHERE p.empresa_id = ? AND p.cliente_id = ? AND p.status <> 'RASCUNHO'
                """;
    }

    private PortalOrcamentoResumoResposta mapearResumo(java.sql.ResultSet rs) throws java.sql.SQLException {
        String veiculo = java.util.stream.Stream.of(rs.getString("marca"), rs.getString("modelo"), rs.getString("versao"))
                .filter(valor -> valor != null && !valor.isBlank()).collect(java.util.stream.Collectors.joining(" "));
        return new PortalOrcamentoResumoResposta(rs.getString("id"), rs.getString("numero"), rs.getString("oficina"),
                rs.getString("placa"), veiculo, rs.getString("problema_relatado"), rs.getString("status"),
                rs.getBigDecimal("total_servicos"), rs.getBigDecimal("total_pecas"), rs.getBigDecimal("total_desconto"),
                rs.getBigDecimal("valor_total"), rs.getTimestamp("data_envio") == null ? null
                : rs.getTimestamp("data_envio").toLocalDateTime(), rs.getTimestamp("token_expira_em") == null ? null
                : rs.getTimestamp("token_expira_em").toLocalDateTime(), rs.getString("ordem_servico_id"));
    }
}
