package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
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
@RequestMapping("/v1/relatorios/custo")
public class RelatorioCustoController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> MODELOS = List.of("CUSTO_VENDA_PECAS", "CUSTO_FIXO", "CUSTO_VARIAVEL", "CUSTO_GERAL");
    private static final Map<String, String> COLUNAS_DATA = Map.of(
            "EMISSAO", "cp.data_emissao", "VENCIMENTO", "cp.data_vencimento", "PAGAMENTO", "cp.data_pagamento");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioCustoController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
    public RelatorioResponse consultar(@RequestParam String modelo, @RequestParam LocalDate dataInicio,
            @RequestParam LocalDate dataFim, @RequestParam(defaultValue = "EMISSAO") String dataReferencia,
            @RequestParam(required = false) List<String> tiposOS, @RequestParam(required = false) List<String> situacoes) {
        return gerar(modelo, dataInicio, dataFim, dataReferencia, tiposOS, situacoes);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
    public ResponseEntity<byte[]> pdf(@RequestParam String modelo, @RequestParam LocalDate dataInicio,
            @RequestParam LocalDate dataFim, @RequestParam(defaultValue = "EMISSAO") String dataReferencia,
            @RequestParam(required = false) List<String> tiposOS, @RequestParam(required = false) List<String> situacoes) {
        RelatorioResponse relatorio = gerar(modelo, dataInicio, dataFim, dataReferencia, tiposOS, situacoes);
        Long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        LocalDateTime emissao = LocalDateTime.now();
        Map<String, Object> params = new HashMap<>();
        params.put("NOME_EMPRESA", empresa.getNomeFantasia() != null ? empresa.getNomeFantasia() : empresa.getRazaoSocial());
        params.put("TITULO", titulo(relatorio.modelo()));
        params.put("PERIODO", relatorio.periodo());
        params.put("DATA_REFERENCIA", modelo.equalsIgnoreCase("CUSTO_VENDA_PECAS")
                ? String.join(", ", tiposOS == null || tiposOS.isEmpty() ? List.of("ORCAMENTO", "GARANTIA", "REPARO", "CORTESIA", "PERDA_TOTAL", "REVISAO") : tiposOS)
                : rotuloData(relatorio.dataReferencia()));
        params.put("SITUACOES", modelo.equalsIgnoreCase("CUSTO_VENDA_PECAS") ? "Todas" : rotuloSituacoes(situacoes));
        params.put("EMISSAO", emissao.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
        params.put("HORA", emissao.format(DateTimeFormatter.ofPattern("HH:mm:ss")));
        params.put("TOTAL", relatorio.total());
        params.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        String template = relatorio.modelo().equals("CUSTO_VENDA_PECAS") ? "custo_venda_pecas" : "custo_despesas";
        List<Map<String, Object>> dados = relatorio.linhas().stream().map(LinhaCusto::paraMapa).toList();
        if (relatorio.modelo().equals("CUSTO_VENDA_PECAS")) {
            BigDecimal venda = relatorio.linhas().stream().map(LinhaCusto::vendaTotal).filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal custo = relatorio.linhas().stream().map(LinhaCusto::custoTotal).filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
            dados = List.of(
                    Map.of("indicador", "Peças vendidas", "valor", venda),
                    Map.of("indicador", "Custo com peças", "valor", custo),
                    Map.of("indicador", "Resultado", "valor", venda.subtract(custo)));
            List<java.time.YearMonth> meses = relatorio.linhas().stream().map(LinhaCusto::dataReferencia).filter(d -> d != null)
                    .map(d -> java.time.YearMonth.from(d.toLocalDate())).distinct().toList();
            String mes = meses.size() == 1 ? meses.get(0).format(DateTimeFormatter.ofPattern("MM/yyyy")) : "Total do período";
            params.put("COLUNA_MES", mes);
        }
        byte[] bytes = jasper.gerarRelatorioPdf(template, params, dados);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-custo.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(bytes);
    }

    private RelatorioResponse gerar(String modelo, LocalDate inicio, LocalDate fim, String referencia, List<String> tiposOS, List<String> situacoes) {
        String modeloNormalizado = modelo == null ? "" : modelo.toUpperCase(Locale.ROOT);
        if (!MODELOS.contains(modeloNormalizado)) throw new IllegalArgumentException("Modelo de custo inválido.");
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        String ref = referencia == null ? "EMISSAO" : referencia.toUpperCase(Locale.ROOT);
        if (!COLUNAS_DATA.containsKey(ref)) throw new IllegalArgumentException("Data de referência inválida.");

        Long empresaId = TenantContext.getCurrentTenant();
        MapSqlParameterSource args = new MapSqlParameterSource().addValue("empresaId", empresaId)
                .addValue("inicio", inicio).addValue("fim", fim);
        List<LinhaCusto> linhas;
        if (modeloNormalizado.equals("CUSTO_VENDA_PECAS")) {
            List<String> selecionados = tiposOS == null || tiposOS.isEmpty()
                    ? List.of("ORCAMENTO", "GARANTIA", "REPARO", "CORTESIA", "PERDA_TOTAL", "REVISAO")
                    : tiposOS.stream().map(v -> v.toUpperCase(Locale.ROOT)).distinct().toList();
            for (String tipo : selecionados) {
                try { TipoOS.valueOf(tipo); }
                catch (IllegalArgumentException ex) { throw new IllegalArgumentException("Tipo de O.S. inválido: " + tipo); }
            }
            args.addValue("tiposOS", selecionados);
            String dataOS = "coalesce(os.data_fim_execucao,os.data_aprovacao_cliente,os.data_abertura)";
            String sql = "select i.id,coalesce(p.codigo_interno,i.produto_id::text,'') codigo,coalesce(i.descricao,p.nome,'Item sem descrição') descricao, "
                    + "os.numero_os,os.tipo_os," + dataOS + " data_referencia,i.quantidade, "
                    + "coalesce(i.preco_custo,p.preco_custo,0)*i.quantidade custo_total,coalesce(i.valor_final,i.valor_total,0) venda_total "
                    + "from ordens_servico os join itens_os_produtos i on i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id "
                    + "left join produtos p on p.id=i.produto_id and p.empresa_id=i.empresa_id "
                    + "where os.empresa_id=:empresaId and " + dataOS + "::date between :inicio and :fim and os.tipo_os in (:tiposOS) "
                    + "order by " + dataOS + ",os.numero_os,i.id";
            linhas = jdbc.query(sql, args, (rs, n) -> {
                BigDecimal custo = rs.getBigDecimal("custo_total");
                BigDecimal venda = rs.getBigDecimal("venda_total");
                return new LinhaCusto(rs.getLong("id"), rs.getString("codigo"), rs.getString("descricao"),
                        rs.getString("numero_os"), rs.getString("tipo_os"), rs.getObject("data_referencia", LocalDateTime.class),
                        rs.getBigDecimal("quantidade"), custo, venda, venda.subtract(custo), null, null, null, null, null);
            });
        } else {
            String dataColuna = COLUNAS_DATA.get(ref);
            List<String> situacoesNormalizadas = situacoes == null || situacoes.isEmpty()
                    ? List.of("ABERTO", "LIQUIDADO")
                    : situacoes.stream().map(v -> v.toUpperCase(Locale.ROOT)).distinct().toList();
            if (situacoesNormalizadas.stream().anyMatch(v -> !List.of("ABERTO", "LIQUIDADO").contains(v)))
                throw new IllegalArgumentException("Situação de custo inválida.");
            String classificacao = switch (modeloNormalizado) {
                case "CUSTO_FIXO" -> " and pc.tipo_despesa='FIXA' ";
                case "CUSTO_VARIAVEL" -> " and pc.tipo_despesa='VARIAVEL' ";
                default -> "";
            };
            String valor = ref.equals("PAGAMENTO") ? "coalesce(cp.valor_pago,0)" : "coalesce(cp.valor_nominal,0)";
            String filtroSituacao = situacoesNormalizadas.size() == 1
                    ? situacoesNormalizadas.get(0).equals("LIQUIDADO") ? " and cp.status='PAGO' " : " and coalesce(cp.status,'ABERTO')<>'PAGO' "
                    : "";
            String sql = "select cp.id,cp.numero_titulo,cp.descricao,coalesce(pc.codigo,'') codigo,coalesce(pc.nome,'Sem plano de contas') plano, "
                    + dataColuna + "::timestamp data_referencia," + valor + " valor,coalesce(pc.tipo_despesa,'SEM_CLASSIFICACAO') tipo_despesa "
                    + "from fin_contas_pagar cp left join fin_plano_contas pc on pc.id=cp.plano_contas_id and pc.empresa_id=cp.empresa_id "
                    + "where cp.empresa_id=:empresaId and " + dataColuna + " between :inicio and :fim "
                    + "and coalesce(cp.status,'')<>'CANCELADO' " + filtroSituacao + classificacao + " order by " + dataColuna + ",pc.codigo,cp.id";
            linhas = jdbc.query(sql, args, (rs, n) -> new LinhaCusto(rs.getLong("id"), rs.getString("codigo"),
                    rs.getString("descricao"), rs.getString("numero_titulo"), rs.getString("tipo_despesa"),
                    rs.getTimestamp("data_referencia").toLocalDateTime(), BigDecimal.ONE, BigDecimal.ZERO,
                    rs.getBigDecimal("valor"), rs.getBigDecimal("valor"), rs.getBigDecimal("valor"),
                    rs.getString("plano"), rs.getString("numero_titulo"), null, null));
        }
        BigDecimal total = linhas.stream().map(l -> modeloNormalizado.equals("CUSTO_VENDA_PECAS")
                        ? (l.resultado() == null ? BigDecimal.ZERO : l.resultado())
                        : (l.valor() == null ? BigDecimal.ZERO : l.valor()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new RelatorioResponse(modeloNormalizado, inicio.format(DATA) + " a " + fim.format(DATA), ref,
                total, linhas);
    }

    private String titulo(String modelo) {
        return switch (modelo) {
            case "CUSTO_VENDA_PECAS" -> "Custo x Venda (Peças)";
            case "CUSTO_FIXO" -> "Custo Fixo";
            case "CUSTO_VARIAVEL" -> "Custo Variável";
            default -> "Custo Geral";
        };
    }

    private String rotuloData(String referencia) {
        return switch (referencia) {
            case "VENCIMENTO" -> "Vencimento";
            case "PAGAMENTO" -> "Pagamento";
            default -> "Emissão";
        };
    }

    private String rotuloSituacoes(List<String> situacoes) {
        if (situacoes == null || situacoes.isEmpty() || situacoes.size() > 1) return "Em aberto e liquidado";
        return situacoes.get(0).equalsIgnoreCase("LIQUIDADO") ? "Liquidado" : "Em aberto";
    }

    public record RelatorioResponse(String modelo, String periodo, String dataReferencia, BigDecimal total, List<LinhaCusto> linhas) { }
    public record LinhaCusto(Long id, String codigo, String descricao, String numeroOs, String tipoOs,
            LocalDateTime dataReferencia, BigDecimal quantidade, BigDecimal custoTotal, BigDecimal vendaTotal,
            BigDecimal resultado, BigDecimal valor, String planoContas, String numeroTitulo,
            BigDecimal custoUnitario, BigDecimal vendaUnitario) {
        Map<String,Object> paraMapa() {
            Map<String,Object> m = new HashMap<>();
            m.put("codigo", codigo); m.put("descricao", descricao); m.put("numeroOs", numeroOs); m.put("tipoOs", tipoOs);
            m.put("dataReferencia", dataReferencia); m.put("quantidade", quantidade); m.put("custoTotal", custoTotal);
            m.put("vendaTotal", vendaTotal); m.put("resultado", resultado); m.put("valor", valor); m.put("planoContas", planoContas);
            m.put("numeroTitulo", numeroTitulo); m.put("custoUnitario", custoUnitario); m.put("vendaUnitario", vendaUnitario);
            m.put("dataTexto", dataReferencia == null ? "" : dataReferencia.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
            return m;
        }
    }
}
