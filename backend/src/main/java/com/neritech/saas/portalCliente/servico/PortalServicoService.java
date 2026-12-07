package com.neritech.saas.portalCliente.servico;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PortalServicoService {
    private final JdbcTemplate jdbc;

    public PortalServicoService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public List<PortalDiagnosticoResposta> listarDiagnosticos(PortalEscopo escopo) {
        return consultarDiagnosticos(escopo, null);
    }

    @Transactional(readOnly = true)
    public List<PortalDiagnosticoResposta> listarDiagnosticosDoVeiculo(PortalEscopo escopo, long veiculoId) {
        boolean autorizado = Boolean.TRUE.equals(jdbc.queryForObject("""
                select exists(select 1 from public.veiculos v
                    where v.id=? and v.empresa_id=? and v.cliente_id=?)
                """, Boolean.class, veiculoId, escopo.empresaId(), escopo.clienteId()));
        if (!autorizado) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado.");
        return consultarDiagnosticos(escopo, veiculoId);
    }

    private List<PortalDiagnosticoResposta> consultarDiagnosticos(PortalEscopo escopo, Long veiculoId) {
        return jdbc.query("""
                select d.id, os.numero_os, v.placa,
                       concat_ws(' ', nullif(btrim(v.marca_informada), ''), nullif(btrim(v.modelo_informado), '')) as veiculo,
                       d.sistema_veiculo, d.componente_especifico, d.problema_identificado,
                       d.solucao_recomendada, d.urgencia, d.impacto_seguranca, d.impacto_dirigibilidade,
                       d.data_diagnostico, d.portal_publicado_em
                from public.diagnosticos d
                join public.ordens_servico os
                  on os.id=d.ordem_servico_id and os.empresa_id=d.empresa_id
                 and os.cliente_id=d.cliente_id and os.veiculo_id=d.veiculo_id
                join public.veiculos v
                  on v.id=d.veiculo_id and v.empresa_id=d.empresa_id and v.cliente_id=d.cliente_id
                where d.empresa_id=? and d.cliente_id=? and d.portal_publicado=true
                  and (?::bigint is null or d.veiculo_id=?)
                order by d.data_diagnostico desc nulls last, d.id desc
                limit 100
                """, (rs, row) -> new PortalDiagnosticoResposta(
                Long.toString(rs.getLong("id")), rs.getString("numero_os"), rs.getString("placa"),
                rs.getString("veiculo"), rs.getString("sistema_veiculo"), rs.getString("componente_especifico"),
                rs.getString("problema_identificado"), rs.getString("solucao_recomendada"), rs.getString("urgencia"),
                (Boolean) rs.getObject("impacto_seguranca"), (Boolean) rs.getObject("impacto_dirigibilidade"),
                rs.getTimestamp("data_diagnostico") == null ? null : rs.getTimestamp("data_diagnostico").toLocalDateTime(),
                rs.getTimestamp("portal_publicado_em").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId(), veiculoId, veiculoId);
    }
}
