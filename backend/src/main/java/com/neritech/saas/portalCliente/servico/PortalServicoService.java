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
    public List<PortalServicoAndamentoResposta> listarAndamentosPendentes(PortalEscopo escopo) {
        return jdbc.query("""
                select os.numero_os, v.placa, os.data_promessa as previsao_entrega,
                       concat_ws(' ', nullif(btrim(v.marca_informada), ''), nullif(btrim(v.modelo_informado), '')) as veiculo,
                       case when s.codigo='PRONTO_RETIRADA' then 'PRONTO_RETIRADA' else s.codigo end as etapa,
                       execucao.execucao_em,
                       case when s.codigo='PRONTO_RETIRADA' then coalesce(os.data_atualizacao, os.data_cadastro) end as pronto_retirada_em
                from public.ordens_servico os
                join public.status_os s
                  on s.id=os.status_id and s.empresa_id=os.empresa_id and s.ativo=true
                join public.veiculos v
                  on v.id=os.veiculo_id and v.empresa_id=os.empresa_id and v.cliente_id=os.cliente_id
                left join lateral (
                  select min(t.data_inicio) as execucao_em
                  from public.itens_os_servicos item
                  join public.tempos_execucao t
                    on t.item_os_servico_id=item.id and t.ordem_servico_id=os.id
                   and t.empresa_id=os.empresa_id
                  where item.ordem_servico_id=os.id and item.empresa_id=os.empresa_id
                    and item.status_execucao='EM_EXECUCAO'
                    and (item.aprovado_cliente=true or os.aprovado_cliente=true)
                    and t.tipo_tempo='EXECUCAO' and t.estado in ('EM_EXECUCAO','PAUSADO')
                ) execucao on true
                where os.empresa_id=? and os.cliente_id=? and os.data_entrega is null
                  and os.tipo_os not in ('ORCAMENTO','VENDA_PRODUTO')
                  and (
                    (s.codigo='AGUARDANDO_APROVACAO' and (
                      exists (
                        select 1 from public.aprovacoes_cliente ac
                        where ac.ordem_servico_id=os.id and ac.status='PENDENTE'
                          and (ac.data_expiracao is null or ac.data_expiracao>current_timestamp)
                      )
                      or exists (
                        select 1 from public.propostas_orcamento p
                        join public.propostas_orcamento_revisoes r
                          on r.proposta_id=p.id and r.numero_revisao=p.revisao_atual
                        where p.ordem_servico_id=os.id and p.empresa_id=os.empresa_id
                          and p.cliente_id=os.cliente_id and p.veiculo_id=os.veiculo_id
                          and p.status='ENVIADO' and (r.expira_em is null or r.expira_em>current_timestamp)
                          and not exists (select 1 from public.propostas_orcamento_decisoes_portal d where d.revisao_id=r.id)
                          and not exists (select 1 from public.propostas_orcamento_respostas_publicas x where x.revisao_id=r.id)
                      )
                    ))
                    or (s.codigo='AGUARDANDO_PECAS' and exists (
                      select 1 from public.itens_os_produtos item
                      where item.ordem_servico_id=os.id and item.empresa_id=os.empresa_id
                        and item.aprovado_cliente=true and coalesce(item.devolvido,false)=false
                        and item.quantidade>0
                    ))
                    or (s.codigo='EM_EXECUCAO' and execucao.execucao_em is not null)
                    or (s.codigo='PRONTO_RETIRADA' and coalesce(os.data_atualizacao, os.data_cadastro) is not null)
                  )
                order by coalesce(execucao.execucao_em, os.data_atualizacao, os.data_cadastro) desc nulls last, os.id desc
                limit 100
                """, (rs, row) -> new PortalServicoAndamentoResposta(
                rs.getString("numero_os"), rs.getString("placa"), rs.getString("veiculo"),
                PortalServicoAndamentoResposta.Etapa.valueOf(rs.getString("etapa")),
                rs.getTimestamp("execucao_em") == null ? null : rs.getTimestamp("execucao_em").toLocalDateTime(),
                rs.getTimestamp("pronto_retirada_em") == null ? null : rs.getTimestamp("pronto_retirada_em").toLocalDateTime(),
                rs.getTimestamp("previsao_entrega") == null ? null : rs.getTimestamp("previsao_entrega").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId());
    }

    @Transactional(readOnly = true)
    public PortalUltimoServicoResposta consultarUltimoServico(PortalEscopo escopo) {
        return jdbc.query("""
                select nullif(btrim(v.placa), '') as placa,
                       concat_ws(' ',
                           coalesce(nullif(btrim(v.marca_informada), ''), nullif(btrim(m.nome), '')),
                           coalesce(nullif(btrim(v.modelo_informado), ''), nullif(btrim(md.nome), ''))) as veiculo,
                       os.data_entrega as realizado_em
                from public.ordens_servico os
                join public.veiculos v
                  on v.id=os.veiculo_id and v.empresa_id=os.empresa_id and v.cliente_id=os.cliente_id
                left join public.marcas_veiculos m on m.id=v.marca_id
                left join public.modelos_veiculos md on md.id=v.modelo_id and md.empresa_id=v.empresa_id
                where os.empresa_id=? and os.cliente_id=? and os.data_entrega is not null
                  and os.tipo_os not in ('ORCAMENTO','VENDA_PRODUTO','PERDA_TOTAL')
                order by os.data_entrega desc, os.id desc
                limit 1
                """, (rs, row) -> new PortalUltimoServicoResposta(rs.getString("placa"),
                rs.getString("veiculo"), rs.getTimestamp("realizado_em").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId()).stream().findFirst().orElse(null);
    }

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
