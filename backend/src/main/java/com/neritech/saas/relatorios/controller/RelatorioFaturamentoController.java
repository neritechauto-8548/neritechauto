package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/relatorios/faturamento")
public class RelatorioFaturamentoController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter MES = DateTimeFormatter.ofPattern("MM/yyyy");
    private static final List<String> TIPOS = List.of("REAL_FISCAL", "REAL_PASSAGEM_TICKET", "TICKET_PECAS_SERVICOS", "REAL_PAGAMENTOS_RECEBIMENTOS");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioFaturamentoController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
    public RelatorioResponse consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "REAL_FISCAL") String tipoRelatorio) {
        var linhas = gerar(dataInicio, dataFim, tipoRelatorio);
        return new RelatorioResponse(tipoRelatorio.toUpperCase(Locale.ROOT), dataInicio.format(DATA) + " a " + dataFim.format(DATA), linhas);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "REAL_FISCAL") String tipoRelatorio) {
        var linhas = gerar(dataInicio, dataFim, tipoRelatorio);
        Long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        LocalDateTime emissao = LocalDateTime.now();
        Map<String, Object> params = new HashMap<>();
        params.put("NOME_EMPRESA", empresa.getNomeFantasia() != null ? empresa.getNomeFantasia() : empresa.getRazaoSocial());
        params.put("TITULO", titulo(tipoRelatorio));
        params.put("PERIODO", dataInicio.format(DATA) + " a " + dataFim.format(DATA));
        params.put("MES", YearMonth.from(dataInicio).format(MES));
        params.put("EMISSAO", emissao.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
        params.put("HORA", emissao.format(DateTimeFormatter.ofPattern("HH:mm:ss")));
        params.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        String modelo = tipoRelatorio.equalsIgnoreCase("REAL_FISCAL") && YearMonth.from(dataInicio).equals(YearMonth.from(dataFim))
                ? "faturamento_real_fiscal" : "faturamento";
        byte[] bytes = jasper.gerarRelatorioPdf(modelo, params, linhas.stream().map(RelatorioLinha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-faturamento.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(bytes);
    }

    private List<RelatorioLinha> gerar(LocalDate inicio, LocalDate fim, String tipo) {
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        String filtro = tipo == null ? "" : tipo.toUpperCase(Locale.ROOT);
        if (!TIPOS.contains(filtro)) throw new IllegalArgumentException("Tipo de relatório inválido.");

        Long empresaId = TenantContext.getCurrentTenant();
        MapSqlParameterSource args = new MapSqlParameterSource().addValue("empresaId", empresaId)
                .addValue("inicio", inicio).addValue("fim", fim);
        Map<YearMonth, Acumulador> meses = new java.util.TreeMap<>();
        YearMonth primeiro = YearMonth.from(inicio), ultimo = YearMonth.from(fim);
        for (YearMonth m = primeiro; !m.isAfter(ultimo); m = m.plusMonths(1)) meses.put(m, new Acumulador());

        acumular("select date_trunc('month', os.data_fim_execucao)::date mes, sum(os.valor_total) valor, count(*) quantidade " +
                "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " +
                "where os.empresa_id=:empresaId and os.tipo_os <> 'VENDA_PRODUTO' and st.finaliza_os=true " +
                "and os.data_fim_execucao::date between :inicio and :fim group by 1", args, meses, (a,v,q)->{a.real=a.real.add(v);a.passagens+=q;});
        acumular("select date_trunc('month', os.data_aprovacao_cliente)::date mes, sum(os.valor_total) valor, count(*) quantidade " +
                "from ordens_servico os where os.empresa_id=:empresaId and os.tipo_os='VENDA_PRODUTO' " +
                "and os.situacao_venda='AUTORIZADA' and os.data_aprovacao_cliente::date between :inicio and :fim group by 1", args, meses, (a,v,q)->a.real=a.real.add(v));
        acumular("select date_trunc('month', n.data_emissao)::date mes, sum(n.valor_total_nf) valor, count(*) quantidade " +
                "from fin_nfe n where n.empresa_id=:empresaId and n.tipo_operacao='SAIDA' and n.status_sefaz='AUTORIZADA' " +
                "and coalesce(n.cancelada,false)=false and n.data_emissao::date between :inicio and :fim group by 1", args, meses, (a,v,q)->a.fiscal=a.fiscal.add(v));
        acumular("select date_trunc('month', os.data_fim_execucao)::date mes, sum(coalesce(p.valor_final,p.valor_total,0)) valor, count(*) quantidade " +
                "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " +
                "join itens_os_produtos p on p.ordem_servico_id=os.id and p.empresa_id=os.empresa_id " +
                "where os.empresa_id=:empresaId and os.tipo_os <> 'VENDA_PRODUTO' and st.finaliza_os=true " +
                "and os.data_fim_execucao::date between :inicio and :fim group by 1", args, meses, (a,v,q)->a.pecas=a.pecas.add(v));
        acumular("select date_trunc('month', os.data_fim_execucao)::date mes, sum(coalesce(s.valor_final,s.valor_total,0)) valor, count(*) quantidade " +
                "from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " +
                "join itens_os_servicos s on s.ordem_servico_id=os.id and s.empresa_id=os.empresa_id " +
                "where os.empresa_id=:empresaId and os.tipo_os <> 'VENDA_PRODUTO' and st.finaliza_os=true " +
                "and os.data_fim_execucao::date between :inicio and :fim group by 1", args, meses, (a,v,q)->a.servicos=a.servicos.add(v));
        acumular("select date_trunc('month', cp.data_pagamento)::date mes, sum(cp.valor_pago) valor, count(*) quantidade " +
                "from fin_contas_pagar cp where cp.empresa_id=:empresaId and cp.data_pagamento between :inicio and :fim " +
                "and cp.valor_pago>0 group by 1", args, meses, (a,v,q)->a.pagamentos=a.pagamentos.add(v));
        acumular("select date_trunc('month', p.data_pagamento)::date mes, sum(p.valor_pago-coalesce(p.valor_troco,0)) valor, count(*) quantidade " +
                "from fin_pagamentos p where p.empresa_id=:empresaId and p.status='CONFIRMADO' " +
                "and p.data_pagamento::date between :inicio and :fim group by 1", args, meses, (a,v,q)->a.recebimentos=a.recebimentos.add(v));

        List<RelatorioLinha> saida = new ArrayList<>();
        meses.forEach((mes, a)->saida.add(new RelatorioLinha(mes.format(MES), a.real, a.fiscal, a.passagens,
                dividir(a.real,a.passagens), a.pecas, a.servicos, dividir(a.pecas,a.passagens), dividir(a.servicos,a.passagens), a.pagamentos, a.recebimentos)));
        return saida;
    }

    private void acumular(String sql, MapSqlParameterSource args, Map<YearMonth, Acumulador> meses, Aplicar aplicar) {
        jdbc.query(sql, args, rs -> {
            YearMonth mes = YearMonth.from(rs.getDate("mes").toLocalDate());
            Acumulador acumulador = meses.get(mes);
            if (acumulador != null) aplicar.aplicar(acumulador, rs.getBigDecimal("valor") == null ? BigDecimal.ZERO : rs.getBigDecimal("valor"), rs.getLong("quantidade"));
        });
    }

    private BigDecimal dividir(BigDecimal valor, long quantidade) { return quantidade == 0 ? BigDecimal.ZERO : valor.divide(BigDecimal.valueOf(quantidade), 2, RoundingMode.HALF_UP); }
    private String titulo(String tipo) { return switch (tipo.toUpperCase(Locale.ROOT)) {
        case "REAL_PASSAGEM_TICKET" -> "Faturamento (Real x Passagem x Ticket Médio)";
        case "TICKET_PECAS_SERVICOS" -> "Faturamento (Ticket Médio Peças x Serviços)";
        case "REAL_PAGAMENTOS_RECEBIMENTOS" -> "Faturamento (Real x Pagamentos x Recebimentos)";
        default -> "Faturamento (Real x Fiscal)";
    }; }

    @FunctionalInterface private interface Aplicar { void aplicar(Acumulador acumulador, BigDecimal valor, long quantidade); }
    private static class Acumulador {
        BigDecimal real=BigDecimal.ZERO, fiscal=BigDecimal.ZERO, pecas=BigDecimal.ZERO, servicos=BigDecimal.ZERO, pagamentos=BigDecimal.ZERO, recebimentos=BigDecimal.ZERO; long passagens;
    }
    public record RelatorioResponse(String tipoRelatorio, String periodo, List<RelatorioLinha> linhas) {}
    public record RelatorioLinha(String mes, BigDecimal real, BigDecimal fiscal, long passagens, BigDecimal ticketMedio,
            BigDecimal pecas, BigDecimal servicos, BigDecimal ticketMedioPecas, BigDecimal ticketMedioServicos,
            BigDecimal pagamentos, BigDecimal recebimentos) {
        Map<String,Object> paraMapa() { Map<String,Object> m=new HashMap<>();m.put("mes",mes);m.put("real",real);m.put("fiscal",fiscal);m.put("passagens",passagens);m.put("ticketMedio",ticketMedio);m.put("pecas",pecas);m.put("servicos",servicos);m.put("ticketMedioPecas",ticketMedioPecas);m.put("ticketMedioServicos",ticketMedioServicos);m.put("pagamentos",pagamentos);m.put("recebimentos",recebimentos);return m; }
    }
}
