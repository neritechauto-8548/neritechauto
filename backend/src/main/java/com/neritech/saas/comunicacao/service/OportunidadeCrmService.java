package com.neritech.saas.comunicacao.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.dto.OportunidadeCrmLinhaResponse;
import com.neritech.saas.comunicacao.dto.OportunidadeCrmResponse;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class OportunidadeCrmService {
    private static final int DIAS_SEM_MOVIMENTO = 180;
    private final NamedParameterJdbcTemplate jdbc;

    public OportunidadeCrmService(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<OportunidadeCrmResponse> resumo() {
        long empresa = TenantAccess.requireCurrent();
        return List.of(
                resumo(empresa, PublicoCrmTemplate.ANIVERSARIANTES, "Aniversariantes do mês", "Clientes", "Enviar parabéns"),
                resumo(empresa, PublicoCrmTemplate.VENDAS_SEM_MOVIMENTO, "Clientes sem movimento em venda", "Clientes", "Reativar"),
                resumo(empresa, PublicoCrmTemplate.OS_SEM_MOVIMENTO, "Clientes sem movimento em O.S", "Clientes", "Reativar"),
                resumo(empresa, PublicoCrmTemplate.PROXIMAS_REVISOES, "Próximas revisões", "Veículos", "Lembrar revisão"),
                resumo(empresa, PublicoCrmTemplate.SERVICOS_FUTUROS, "Serviços futuros", "Veículos", "Lembrar cliente"));
    }

    public List<OportunidadeCrmLinhaResponse> listar(PublicoCrmTemplate publico) {
        if (publico == PublicoCrmTemplate.PESQUISA_SATISFACAO) {
            throw new BusinessException("O público de pesquisa de satisfação não é um segmento de oportunidades.");
        }
        long empresa = TenantAccess.requireCurrent();
        MapSqlParameterSource params = parametros(empresa);
        return jdbc.query(sql(publico), params, (rs, row) -> new OportunidadeCrmLinhaResponse(
                rs.getLong("cliente_id"), rs.getString("nome"), rs.getString("email"),
                rs.getString("veiculo"), rs.getString("detalhe")));
    }

    public List<Long> destinatarios(PublicoCrmTemplate publico) {
        return listar(publico).stream().map(OportunidadeCrmLinhaResponse::clienteId).distinct().toList();
    }

    private OportunidadeCrmResponse resumo(long empresa, PublicoCrmTemplate publico, String nome, String unidade, String acao) {
        String contagem = publico == PublicoCrmTemplate.PROXIMAS_REVISOES || publico == PublicoCrmTemplate.SERVICOS_FUTUROS
                ? "COUNT(DISTINCT veiculo)" : "COUNT(DISTINCT cliente_id)";
        long quantidade = jdbc.queryForObject("SELECT " + contagem + " FROM (" + sql(publico) + ") oportunidades",
                parametros(empresa), Long.class);
        return new OportunidadeCrmResponse(publico, nome, unidade, acao, quantidade);
    }

    private MapSqlParameterSource parametros(long empresa) {
        return new MapSqlParameterSource().addValue("empresa", empresa).addValue("dias", DIAS_SEM_MOVIMENTO);
    }

    private String sql(PublicoCrmTemplate publico) {
        String linha = "SELECT c.id AS cliente_id, COALESCE(NULLIF(c.nome_completo,''), NULLIF(c.nome_fantasia,''), c.razao_social, 'Cliente') AS nome, c.email, CAST(NULL AS VARCHAR) AS veiculo, ";
        String base = " FROM cliente c WHERE c.empresa_id = :empresa AND c.status = 'ATIVO' AND c.email IS NOT NULL AND c.email ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$' ";
        return switch (publico) {
            case ANIVERSARIANTES -> line(linha, "'Aniversário neste mês' AS detalhe", base + "AND c.data_nascimento IS NOT NULL AND EXTRACT(MONTH FROM c.data_nascimento) = EXTRACT(MONTH FROM CURRENT_DATE)");
            case OS_SEM_MOVIMENTO -> line(linha, "'Última O.S. há mais de 180 dias' AS detalhe", base + "AND EXISTS (SELECT 1 FROM ordens_servico o WHERE o.empresa_id = c.empresa_id AND o.cliente_id = c.id) AND NOT EXISTS (SELECT 1 FROM ordens_servico o WHERE o.empresa_id = c.empresa_id AND o.cliente_id = c.id AND COALESCE(o.data_entrega, o.data_fim_execucao, o.data_atualizacao, o.data_cadastro) >= CURRENT_DATE - (:dias * INTERVAL '1 day'))");
            case VENDAS_SEM_MOVIMENTO -> line(linha, "'Última venda há mais de 180 dias' AS detalhe", base + "AND EXISTS (SELECT 1 FROM fin_contas_receber r WHERE r.empresa_id = c.empresa_id AND r.cliente_id = c.id AND r.tipo_titulo = 'VENDA_BALCAO') AND NOT EXISTS (SELECT 1 FROM fin_contas_receber r WHERE r.empresa_id = c.empresa_id AND r.cliente_id = c.id AND r.tipo_titulo = 'VENDA_BALCAO' AND r.data_emissao >= CURRENT_DATE - (:dias * INTERVAL '1 day'))");
            case PROXIMAS_REVISOES -> "SELECT c.id AS cliente_id, COALESCE(NULLIF(c.nome_completo,''), NULLIF(c.nome_fantasia,''), c.razao_social, 'Cliente') AS nome, c.email, v.placa AS veiculo, CASE WHEN v.proxima_revisao_km IS NOT NULL AND v.quilometragem_atual >= v.proxima_revisao_km THEN 'Revisão por quilometragem' ELSE 'Revisão nos próximos 30 dias' END AS detalhe FROM veiculos v JOIN cliente c ON c.id = v.cliente_id AND c.empresa_id = v.empresa_id WHERE v.empresa_id = :empresa AND v.status = 'ATIVO' AND c.status = 'ATIVO' AND c.email IS NOT NULL AND c.email ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$' AND ((v.proxima_revisao_data BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days') OR (v.proxima_revisao_km IS NOT NULL AND v.quilometragem_atual >= v.proxima_revisao_km))";
            case SERVICOS_FUTUROS -> "SELECT c.id AS cliente_id, COALESCE(NULLIF(c.nome_completo,''), NULLIF(c.nome_fantasia,''), c.razao_social, 'Cliente') AS nome, c.email, v.placa AS veiculo, CONCAT('Agendamento em ', to_char(a.data_agendamento, 'DD/MM/YYYY')) AS detalhe FROM agd_agendamentos a JOIN cliente c ON c.id = a.cliente_id AND c.empresa_id = a.empresa_id JOIN veiculos v ON v.id = a.veiculo_id AND v.empresa_id = a.empresa_id WHERE a.empresa_id = :empresa AND a.data_agendamento > CURRENT_DATE AND a.status IN ('AGENDADO','CONFIRMADO') AND c.status = 'ATIVO' AND c.email IS NOT NULL AND c.email ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'";
            case PESQUISA_SATISFACAO -> throw new IllegalArgumentException("Público não é uma oportunidade.");
        };
    }

    private String line(String select, String detalhe, String from) {
        return select + detalhe + from;
    }
}
