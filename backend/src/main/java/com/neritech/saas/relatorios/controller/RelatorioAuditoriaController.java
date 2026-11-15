package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/relatorios/auditoria")
public class RelatorioAuditoriaController {
    private static final Map<String, String> REGRAS = Map.of(
            "OS_SEM_FINANCEIRO", "O.S. fechada sem financeiro",
            "OS_VALOR_DIVERGENTE", "O.S. fechada com valor líquido diferente do financeiro",
            "OS_SEM_COMISSAO", "O.S. fechada sem comissão",
            "OS_COMISSAO_ACIMA_SERVICO", "O.S. fechada com comissão maior que o valor do serviço",
            "ITEM_VENDA_ABAIXO_CUSTO", "Item de O.S./venda direta com valor de venda menor que o custo",
            "ITEM_VALOR_ZERADO", "Item de O.S./venda direta com valor de venda ou custo zerado");

    private final NamedParameterJdbcTemplate jdbc;

    public RelatorioAuditoriaController(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
    public List<LinhaAuditoria> consultar(@RequestParam String regra,
            @RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim) {
        String codigo = regra == null ? "" : regra.toUpperCase(java.util.Locale.ROOT);
        if (!REGRAS.containsKey(codigo)) throw new IllegalArgumentException("Regra de auditoria inválida.");
        if (dataInicio == null || dataFim == null || dataInicio.isAfter(dataFim)
                || dataFim.isAfter(dataInicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");

        Long empresaId = TenantContext.getCurrentTenant();
        var params = new MapSqlParameterSource().addValue("empresaId", empresaId)
                .addValue("inicio", dataInicio).addValue("fim", dataFim);
        String sql = sql(codigo);
        return jdbc.query(sql, params, (rs, n) -> new LinhaAuditoria(
                rs.getLong("id"), rs.getString("numero_os"), rs.getString("tipo_os"),
                rs.getObject("data_referencia", LocalDateTime.class), REGRAS.get(codigo),
                rs.getBigDecimal("valor_ordem"), rs.getBigDecimal("valor_financeiro"),
                rs.getBigDecimal("valor_venda"), rs.getBigDecimal("valor_custo"),
                rs.getBigDecimal("valor_comissao"), rs.getBigDecimal("diferenca"),
                rs.getString("detalhe")));
    }

    private static String sql(String regra) {
        String fechamento = "st.finaliza_os=true and os.data_fim_execucao::date between :inicio and :fim";
        String finJoin = "left join fin_contas_receber cr on cr.empresa_id=os.empresa_id and cr.numero_titulo=os.numero_os";
        return switch (regra) {
            case "OS_SEM_FINANCEIRO" -> "select os.id,os.numero_os,os.tipo_os,os.data_fim_execucao data_referencia,os.valor_total valor_ordem, "
                    + "null::numeric valor_financeiro,null::numeric valor_venda,null::numeric valor_custo,null::numeric valor_comissao, "
                    + "os.valor_total diferenca,'Não existe título a receber com o número da O.S.' detalhe "
                    + "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " + finJoin
                    + " where os.empresa_id=:empresaId and " + fechamento + " and cr.id is null order by os.data_fim_execucao,os.id";
            case "OS_VALOR_DIVERGENTE" -> "select os.id,os.numero_os,os.tipo_os,os.data_fim_execucao data_referencia,os.valor_total valor_ordem,cr.valor_nominal valor_financeiro, "
                    + "null::numeric valor_venda,null::numeric valor_custo,null::numeric valor_comissao,os.valor_total-cr.valor_nominal diferenca, "
                    + "'Valor da O.S. diferente do valor nominal do título a receber.' detalhe "
                    + "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " + finJoin
                    + " where os.empresa_id=:empresaId and " + fechamento + " and cr.id is not null "
                    + "and abs(os.valor_total-cr.valor_nominal)>0.01 order by os.data_fim_execucao,os.id";
            case "OS_SEM_COMISSAO" -> "select os.id,os.numero_os,os.tipo_os,os.data_fim_execucao data_referencia,os.valor_total valor_ordem, "
                    + "null::numeric valor_financeiro,null::numeric valor_venda,null::numeric valor_custo,coalesce(sum(i.comissao_valor),0) valor_comissao, "
                    + "coalesce(sum(i.valor_final),0) diferenca,'O.S. fechada com serviço sem comissão calculada.' detalhe "
                    + "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id "
                    + "join itens_os_servicos i on i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id "
                    + "where os.empresa_id=:empresaId and " + fechamento
                    + " group by os.id,os.numero_os,os.tipo_os,os.data_fim_execucao,os.valor_total "
                    + "having coalesce(sum(i.valor_final),0)>0 and coalesce(sum(i.comissao_valor),0)=0 order by os.data_fim_execucao,os.id";
            case "OS_COMISSAO_ACIMA_SERVICO" -> "select os.id,os.numero_os,os.tipo_os,os.data_fim_execucao data_referencia,os.valor_total valor_ordem, "
                    + "null::numeric valor_financeiro,null::numeric valor_venda,null::numeric valor_custo,coalesce(sum(i.comissao_valor),0) valor_comissao, "
                    + "coalesce(sum(i.comissao_valor),0)-coalesce(sum(i.valor_final),0) diferenca,'Comissão total maior que o valor final dos serviços.' detalhe "
                    + "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id "
                    + "join itens_os_servicos i on i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id "
                    + "where os.empresa_id=:empresaId and " + fechamento
                    + " group by os.id,os.numero_os,os.tipo_os,os.data_fim_execucao,os.valor_total "
                    + "having coalesce(sum(i.comissao_valor),0)>coalesce(sum(i.valor_final),0) order by os.data_fim_execucao,os.id";
            case "ITEM_VENDA_ABAIXO_CUSTO" -> itemSql("coalesce(i.valor_final,0)<coalesce(i.preco_custo,0)*coalesce(i.quantidade,0)");
            case "ITEM_VALOR_ZERADO" -> itemSql("coalesce(i.valor_final,0)=0 or coalesce(i.preco_custo,0)*coalesce(i.quantidade,0)=0");
            default -> throw new IllegalArgumentException("Regra de auditoria inválida.");
        };
    }

    private static String itemSql(String condicao) {
        return "select os.id,os.numero_os,os.tipo_os,coalesce(os.data_fim_execucao,os.data_aprovacao_cliente) data_referencia,os.valor_total valor_ordem,null::numeric valor_financeiro, "
                + "i.valor_final valor_venda,i.preco_custo*coalesce(i.quantidade,0) valor_custo,null::numeric valor_comissao, "
                + "coalesce(i.valor_final,0)-coalesce(i.preco_custo,0)*coalesce(i.quantidade,0) diferenca,coalesce(i.descricao,'Item sem descrição') detalhe "
                + "from ordens_servico os left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id "
                + "join itens_os_produtos i on i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id "
                + "where os.empresa_id=:empresaId and (st.finaliza_os=true or (os.tipo_os='VENDA_PRODUTO' and os.situacao_venda='AUTORIZADA')) "
                + "and coalesce(os.data_fim_execucao,os.data_aprovacao_cliente)::date between :inicio and :fim and (" + condicao + ") order by coalesce(os.data_fim_execucao,os.data_aprovacao_cliente),os.id,i.id";
    }

    public record LinhaAuditoria(Long id, String numeroOs, String tipoOs, LocalDateTime dataReferencia,
            String regra, BigDecimal valorOrdem, BigDecimal valorFinanceiro, BigDecimal valorVenda,
            BigDecimal valorCusto, BigDecimal valorComissao, BigDecimal diferenca, String detalhe) { }
}
