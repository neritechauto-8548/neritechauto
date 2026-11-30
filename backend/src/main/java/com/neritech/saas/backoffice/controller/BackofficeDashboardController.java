package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeDashboardResponse;
import com.neritech.saas.backoffice.dto.BackofficeDashboardPonto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/v1/backoffice/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('dashboard.visualizar')")
@Tag(name = "Backoffice — início")
public class BackofficeDashboardController {
    private final JdbcTemplate banco;

    @GetMapping("/metrics")
    @Operation(summary = "Indicadores reais de cadastro e situação comercial das oficinas, com séries diárias, semanais, mensais ou anuais")
    public BackofficeDashboardResponse indicadores(@RequestParam(defaultValue = "MES") String agrupamentoSolicitado) {
        Agrupamento agrupamento = Agrupamento.de(agrupamentoSolicitado);
        BackofficeDashboardResponse atuais = banco.queryForObject("""
                with ultima_assinatura as (
                    select distinct on (a.empresa_id) a.*
                    from assinaturas_empresas a
                    order by a.empresa_id, a.data_fim desc, a.id desc
                ), comercial as (
                    select e.id, e.ativo, e.bloqueio_comercial_admin, e.isencao_cobranca_interna,
                           e.data_cadastro, a.status as status_assinatura, a.stripe_status,
                           a.periodicidade, a.valor_mensal, a.valor_anual, a.desconto_percentual,
                           a.data_fim, a.trial_ends_at, a.grace_period_ends_at, a.cancelamento_ao_fim_periodo,
                           p.moeda as moeda_plano
                    from empresa e left join ultima_assinatura a on a.empresa_id = e.id
                    left join planos_assinatura p on p.id = a.plano_id
                ), indicadores as (
                    select count(*) as total,
                           count(*) filter (where ativo = true) as operacionalmente_ativas,
                           count(*) filter (where bloqueio_comercial_admin = false and (
                               isencao_cobranca_interna = true
                               or (status_assinatura = 'ATIVO' and (coalesce(cancelamento_ao_fim_periodo, false) = false or data_fim >= current_date))
                               or (status_assinatura = 'TESTE' and (trial_ends_at is null or trial_ends_at > current_timestamp) and data_fim >= current_date)
                               or (status_assinatura = 'ATRASADO' and grace_period_ends_at > current_timestamp)
                           )) as acesso_liberado,
                           count(*) filter (where status_assinatura = 'TESTE'
                               and (trial_ends_at is null or trial_ends_at > current_timestamp)
                               and data_fim >= current_date) as avaliacao,
                           count(*) filter (where stripe_status = 'active' and status_assinatura = 'ATIVO'
                               and isencao_cobranca_interna = false and data_fim >= current_date) as pagantes,
                           count(*) filter (where stripe_status = 'active' and status_assinatura = 'ATIVO'
                               and isencao_cobranca_interna = false and data_fim >= current_date
                               and moeda_plano = 'BRL'
                               and (coalesce(periodicidade, 'MENSAL') <> 'ANUAL' or valor_anual is not null)) as pagantes_brl,
                           count(*) filter (where stripe_status in ('past_due', 'unpaid')
                               or status_assinatura in ('ATRASADO', 'NAO_PAGO')) as inadimplentes,
                           count(*) filter (where bloqueio_comercial_admin = true
                               or status_assinatura = 'SUSPENSO' or stripe_status = 'paused') as suspensas,
                           count(*) filter (where status_assinatura in ('CANCELADO', 'INATIVO')
                               or stripe_status = 'canceled') as canceladas,
                           count(*) filter (where data_cadastro >= current_date
                               and data_cadastro < current_date + interval '1 day') as hoje,
                           count(*) filter (where date_trunc('month', data_cadastro) = date_trunc('month', current_date)) as mes,
                           count(*) filter (where stripe_status = 'active' and status_assinatura = 'ATIVO'
                               and data_fim between current_date and current_date + interval '30 days') as vencendo,
                           coalesce(sum((case when periodicidade = 'ANUAL' then valor_anual / 12.0 else valor_mensal end)
                               * greatest(0, 1 - coalesce(desconto_percentual, 0) / 100.0)) filter (
                                where stripe_status = 'active' and status_assinatura = 'ATIVO'
                                 and isencao_cobranca_interna = false and data_fim >= current_date and moeda_plano = 'BRL'
                                 and (coalesce(periodicidade, 'MENSAL') <> 'ANUAL' or valor_anual is not null)), 0) as mrr
                    from comercial
                )
                select i.*,
                       (select coalesce(sum(p.valor), 0) from pagamentos_assinaturas p
                        where p.status = 'PAGO' and p.moeda = 'BRL') as receita_recebida,
                       case when i.pagantes_brl > 0 then i.mrr / i.pagantes_brl else 0 end as ticket_medio
                from indicadores i
                """, (rs, row) -> {
            BigDecimal mrr = rs.getBigDecimal("mrr");
            return new BackofficeDashboardResponse(
                    rs.getLong("total"), rs.getLong("operacionalmente_ativas"), rs.getLong("acesso_liberado"),
                    rs.getLong("avaliacao"),
                    rs.getLong("pagantes"), rs.getLong("inadimplentes"), rs.getLong("suspensas"),
                    rs.getLong("canceladas"), rs.getLong("hoje"), rs.getLong("mes"),
                    rs.getLong("vencendo"), mrr, mrr.multiply(BigDecimal.valueOf(12)),
                    rs.getBigDecimal("receita_recebida"), rs.getBigDecimal("ticket_medio"), true,
                    agrupamento.name(), null, List.of());
        });
        String sqlSerie = """
                with limites as (
                    select date_trunc('%s', current_timestamp at time zone 'America/Fortaleza')
                               - interval '%d %s' as inicio,
                           date_trunc('%s', current_timestamp at time zone 'America/Fortaleza') as fim,
                           interval '1 %s' as passo
                ), periodos as (
                    select generate_series(l.inicio, l.fim, l.passo) as periodo from limites l
                ), cadastros as (
                    select date_trunc('%s', data_cadastro) as periodo, count(*) as total
                    from empresa
                    where data_cadastro >= (select inicio from limites)
                      and data_cadastro < (select fim + passo from limites)
                    group by 1
                ), recebimentos as (
                    select date_trunc('%s', pago_em at time zone 'America/Fortaleza') as periodo,
                           sum(valor) as total
                    from pagamentos_assinaturas
                    where status = 'PAGO' and moeda = 'BRL'
                      and pago_em >= ((select inicio from limites) at time zone 'America/Fortaleza')
                      and pago_em < ((select fim + passo from limites) at time zone 'America/Fortaleza')
                    group by 1
                )
                select to_char(p.periodo::date, 'YYYY-MM-DD') as competencia,
                       coalesce(c.total, 0) as novos_cadastros,
                       coalesce(r.total, 0) as receita_recebida_brl
                from periodos p left join cadastros c on c.periodo = p.periodo
                left join recebimentos r on r.periodo = p.periodo
                order by p.periodo
                """.formatted(agrupamento.granularidade, agrupamento.periodosAnteriores, agrupamento.unidade,
                agrupamento.granularidade, agrupamento.unidade, agrupamento.granularidade,
                agrupamento.granularidade);
        List<BackofficeDashboardPonto> serie = banco.query(sqlSerie, (rs, row) -> new BackofficeDashboardPonto(rs.getString("competencia"),
                rs.getLong("novos_cadastros"), rs.getBigDecimal("receita_recebida_brl")));
        String sqlComparacao = """
                with limites as (
                    select date_trunc('%s', current_timestamp at time zone 'America/Fortaleza')
                               - interval '%d %s' as inicio,
                           date_trunc('%s', current_timestamp at time zone 'America/Fortaleza')
                               + interval '1 %s' as fim,
                           interval '%d %s' as janela
                ), empresas as (
                    select count(*) filter (where data_cadastro >= l.inicio and data_cadastro < l.fim) as atual,
                           count(*) filter (where data_cadastro >= l.inicio - l.janela and data_cadastro < l.inicio) as anterior
                    from empresa cross join limites l
                ), receita as (
                    select coalesce(sum(valor) filter (where pago_em >= (l.inicio at time zone 'America/Fortaleza')
                                                         and pago_em < (l.fim at time zone 'America/Fortaleza')), 0) as atual,
                           coalesce(sum(valor) filter (where pago_em >= ((l.inicio - l.janela) at time zone 'America/Fortaleza')
                                                         and pago_em < (l.inicio at time zone 'America/Fortaleza')), 0) as anterior
                    from pagamentos_assinaturas cross join limites l
                    where status = 'PAGO' and moeda = 'BRL'
                )
                select e.atual as cadastros_atual, e.anterior as cadastros_anterior,
                       r.atual as receita_atual, r.anterior as receita_anterior
                from empresas e cross join receita r
                """.formatted(agrupamento.granularidade, agrupamento.periodosAnteriores,
                agrupamento.unidade, agrupamento.granularidade, agrupamento.unidade,
                agrupamento.periodosAnteriores + 1, agrupamento.unidade);
        com.neritech.saas.backoffice.dto.BackofficeDashboardComparacao comparacao = banco.queryForObject(
                sqlComparacao, (rs, row) -> new com.neritech.saas.backoffice.dto.BackofficeDashboardComparacao(
                        rs.getLong("cadastros_atual"), rs.getLong("cadastros_anterior"),
                        rs.getBigDecimal("receita_atual"), rs.getBigDecimal("receita_anterior")));
        return new BackofficeDashboardResponse(atuais.totalOficinas(), atuais.oficinasOperacionalmenteAtivas(),
                atuais.oficinasComAcessoLiberado(), atuais.oficinasEmAvaliacao(), atuais.oficinasPagantes(),
                atuais.oficinasInadimplentes(), atuais.oficinasSuspensas(), atuais.oficinasCanceladas(),
                atuais.novosCadastrosHoje(), atuais.novosCadastrosNoMes(), atuais.assinaturasProximasVencimento(),
                atuais.mrrBrl(), atuais.arrBrl(), atuais.receitaRecebidaBrl(), atuais.ticketMedioBrl(),
                atuais.metricasComerciaisDisponiveis(), agrupamento.name(), comparacao, serie);
    }

    private enum Agrupamento {
        DIA("day", 29, "day"), SEMANA("week", 11, "week"), MES("month", 11, "month"), ANO("year", 4, "year");

        private final String granularidade;
        private final int periodosAnteriores;
        private final String unidade;

        Agrupamento(String granularidade, int periodosAnteriores, String unidade) {
            this.granularidade = granularidade;
            this.periodosAnteriores = periodosAnteriores;
            this.unidade = unidade;
        }

        static Agrupamento de(String valor) {
            try { return Agrupamento.valueOf(valor == null ? "" : valor.trim().toUpperCase(Locale.ROOT)); }
            catch (IllegalArgumentException invalido) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agrupamento deve ser DIA, SEMANA, MES ou ANO.");
            }
        }
    }
}
