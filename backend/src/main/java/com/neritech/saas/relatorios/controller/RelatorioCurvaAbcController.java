package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/relatorios/curva-abc")
public class RelatorioCurvaAbcController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Map<String, String> DATA_REFERENCIA = Map.of(
            "ENTRADA", "os.data_abertura", "AUTORIZACAO", "os.data_aprovacao_cliente",
            "FECHAMENTO", "os.data_fim_execucao", "PREVISAO_ENTREGA", "os.data_promessa",
            "ENTREGA", "os.data_entrega");
    private static final List<String> TIPOS_VALIDOS = List.of("ORCAMENTO", "GARANTIA", "REPARO", "CORTESIA", "PERDA_TOTAL", "REVISAO");
    private static final List<String> SITUACOES_VALIDAS = List.of("ABERTOS", "AUTORIZADOS", "FECHADOS", "CANCELADOS");
    private static final List<String> ITENS_VALIDOS = List.of("PECAS", "PECAS_FORNECIDAS", "SERVICOS", "SERVICOS_TERCEIROS");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresaRepository;
    private final JasperRelatorioService jasper;

    public RelatorioCurvaAbcController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresaRepository,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresaRepository = empresaRepository;
        this.jasper = jasper;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorio_curva_abc')")
    public List<Map<String, Object>> consultar(
            @RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String referencia,
            @RequestParam(defaultValue = "AMBOS") String fonte,
            @RequestParam(defaultValue = "QUANTIDADE") String classificacao,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(required = false) List<String> tipos,
            @RequestParam(required = false) List<String> itens) {
        return gerarLinhas(dataInicio, dataFim, referencia, fonte, classificacao, situacoes, tipos, itens);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorio_curva_abc')")
    public ResponseEntity<byte[]> pdf(
            @RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String referencia,
            @RequestParam(defaultValue = "AMBOS") String fonte,
            @RequestParam(defaultValue = "QUANTIDADE") String classificacao,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(required = false) List<String> tipos,
            @RequestParam(required = false) List<String> itens) {
        List<Map<String, Object>> linhas = gerarLinhas(dataInicio, dataFim, referencia, fonte, classificacao, situacoes, tipos, itens);
        Long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresaRepository.findById(empresaId).orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("NOME_EMPRESA", empresa.getNomeFantasia() != null ? empresa.getNomeFantasia() : empresa.getRazaoSocial());
        parametros.put("TITULO", "Relatório de Curva ABC");
        parametros.put("PERIODO", dataInicio.format(DATA) + " até " + dataFim.format(DATA));
        parametros.put("FONTE", fonte);
        parametros.put("CLASSIFICACAO", classificacao.equalsIgnoreCase("VALOR") ? "Valor" : "Quantidade");
        parametros.put("SITUACOES", String.join(", ", situacoes == null ? List.of() : situacoes));
        var emissao = java.time.LocalDateTime.now();
        parametros.put("EMISSAO", emissao.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
        parametros.put("HORA", emissao.format(DateTimeFormatter.ofPattern("HH:mm:ss")));
        byte[] arquivo = jasper.gerarRelatorioPdf("curva_abc", parametros, linhas);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-curva-abc.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private List<Map<String, Object>> gerarLinhas(LocalDate inicio, LocalDate fim, String referencia, String fonte,
            String classificacao, List<String> situacoes, List<String> tipos, List<String> itens) {
        if (inicio == null || fim == null || inicio.isAfter(fim)) throw new IllegalArgumentException("Informe um período válido.");
        String colunaData = DATA_REFERENCIA.get(referencia == null ? "" : referencia.toUpperCase(Locale.ROOT));
        if (colunaData == null) throw new IllegalArgumentException("Data de referência inválida.");
        if (!List.of("OS", "VENDA_DIRETA", "AMBOS").contains(fonte.toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("Fonte inválida.");
        if (!List.of("QUANTIDADE", "VALOR").contains(classificacao.toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("Classificação inválida.");
        validarSelecao(situacoes, SITUACOES_VALIDAS, "situação");
        validarSelecao(tipos, TIPOS_VALIDOS, "tipo de ordem");
        validarSelecao(itens, ITENS_VALIDOS, "item");

        Long empresaId = TenantContext.getCurrentTenant();
        MapSqlParameterSource args = new MapSqlParameterSource().addValue("empresaId", empresaId)
                .addValue("inicio", inicio).addValue("fim", fim);
        String fonteSql = switch (fonte.toUpperCase(Locale.ROOT)) {
            case "OS" -> " and os.tipo_os <> 'VENDA_PRODUTO' ";
            case "VENDA_DIRETA" -> " and os.tipo_os = 'VENDA_PRODUTO' ";
            default -> "";
        };
        String tipoSql = "";
        if (tipos != null && !tipos.isEmpty()) {
            tipoSql = " and os.tipo_os in (:tipos) ";
            args.addValue("tipos", tipos.stream().map(s -> s.toUpperCase(Locale.ROOT)).toList());
        }
        String situacaoSql = situacaoSql(situacoes, args);
        List<String> tiposItem = itens == null || itens.isEmpty() ? ITENS_VALIDOS : itens.stream().map(s -> s.toUpperCase(Locale.ROOT)).toList();
        List<String> branches = new ArrayList<>();
        if (tiposItem.contains("PECAS")) branches.add("select os.id, os.cliente_id, c.cpf, c.cnpj, coalesce(c.nome_fantasia,c.nome_completo,'Cliente não identificado') nome_cliente, p.quantidade, coalesce(p.valor_final,p.valor_total,0) valor, 'PEÇA' tipo_item, os.tipo_os, os.aprovado_cliente, st.finaliza_os, st.cancela_os from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id join itens_os_produtos p on p.ordem_servico_id=os.id and p.empresa_id=os.empresa_id where (p.fornecedor_id is null) and 'PECAS' in (:itensSelecionados) and os.empresa_id=:empresaId and " + colunaData + "::date between :inicio and :fim" + fonteSql + tipoSql + situacaoSql);
        if (tiposItem.contains("PECAS_FORNECIDAS")) branches.add("select os.id, os.cliente_id, c.cpf, c.cnpj, coalesce(c.nome_fantasia,c.nome_completo,'Cliente não identificado') nome_cliente, p.quantidade, coalesce(p.valor_final,p.valor_total,0) valor, 'PEÇA FORNECIDA' tipo_item, os.tipo_os, os.aprovado_cliente, st.finaliza_os, st.cancela_os from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id join itens_os_produtos p on p.ordem_servico_id=os.id and p.empresa_id=os.empresa_id where (p.fornecedor_id is not null) and 'PECAS_FORNECIDAS' in (:itensSelecionados) and os.empresa_id=:empresaId and " + colunaData + "::date between :inicio and :fim" + fonteSql + tipoSql + situacaoSql);
        if (tiposItem.contains("SERVICOS")) branches.add("select os.id, os.cliente_id, c.cpf, c.cnpj, coalesce(c.nome_fantasia,c.nome_completo,'Cliente não identificado') nome_cliente, s.quantidade, coalesce(s.valor_final,s.valor_total,0) valor, 'SERVIÇO' tipo_item, os.tipo_os, os.aprovado_cliente, st.finaliza_os, st.cancela_os from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id join itens_os_servicos s on s.ordem_servico_id=os.id and s.empresa_id=os.empresa_id where s.mecanico_executor_id is not null and 'SERVICOS' in (:itensSelecionados) and os.empresa_id=:empresaId and " + colunaData + "::date between :inicio and :fim" + fonteSql + tipoSql + situacaoSql);
        if (tiposItem.contains("SERVICOS_TERCEIROS")) branches.add("select os.id, os.cliente_id, c.cpf, c.cnpj, coalesce(c.nome_fantasia,c.nome_completo,'Cliente não identificado') nome_cliente, s.quantidade, coalesce(s.valor_final,s.valor_total,0) valor, 'SERVIÇO DE TERCEIRO' tipo_item, os.tipo_os, os.aprovado_cliente, st.finaliza_os, st.cancela_os from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id join itens_os_servicos s on s.ordem_servico_id=os.id and s.empresa_id=os.empresa_id where s.mecanico_executor_id is null and 'SERVICOS_TERCEIROS' in (:itensSelecionados) and os.empresa_id=:empresaId and " + colunaData + "::date between :inicio and :fim" + fonteSql + tipoSql + situacaoSql);
        if (branches.isEmpty()) return List.of();
        args.addValue("itensSelecionados", tiposItem);
        String sql = "select cliente_id, cpf, cnpj, nome_cliente, sum(quantidade) quantidade, sum(valor) valor from (" + String.join(" union all ", branches) + ") itens group by cliente_id, cpf, cnpj, nome_cliente";
        List<Map<String, Object>> linhas = jdbc.query(sql, args, (rs, row) -> {
            Map<String, Object> item = new HashMap<>();
            item.put("clienteId", rs.getObject("cliente_id", Long.class));
            item.put("cpfCnpj", rs.getString("cpf") != null ? rs.getString("cpf") : rs.getString("cnpj"));
            item.put("cliente", rs.getString("nome_cliente"));
            item.put("quantidade", rs.getBigDecimal("quantidade"));
            item.put("valorTotal", rs.getBigDecimal("valor"));
            return item;
        });
        String criterio = classificacao.toUpperCase(Locale.ROOT);
        linhas.sort((a,b) -> ((BigDecimal)b.get(criterio.equals("VALOR") ? "valorTotal" : "quantidade")).compareTo((BigDecimal)a.get(criterio.equals("VALOR") ? "valorTotal" : "quantidade")));
        BigDecimal total = linhas.stream().map(l -> (BigDecimal)l.get(criterio.equals("VALOR") ? "valorTotal" : "quantidade")).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal acumulado = BigDecimal.ZERO;
        for (Map<String,Object> linha : linhas) {
            BigDecimal valor = (BigDecimal)linha.get(criterio.equals("VALOR") ? "valorTotal" : "quantidade");
            BigDecimal percentual = total.signum() == 0 ? BigDecimal.ZERO : valor.multiply(BigDecimal.valueOf(100)).divide(total, 2, RoundingMode.HALF_UP);
            acumulado = acumulado.add(percentual);
            linha.put("percentual", percentual);
            linha.put("percentualAcumulado", acumulado);
            linha.put("classe", acumulado.compareTo(BigDecimal.valueOf(85)) <= 0 || acumulado.subtract(percentual).compareTo(BigDecimal.valueOf(85)) < 0 ? "A" : acumulado.compareTo(BigDecimal.valueOf(95)) <= 0 ? "B" : "C");
        }
        return linhas;
    }

    private String situacaoSql(List<String> situacoes, MapSqlParameterSource args) {
        if (situacoes == null || situacoes.isEmpty()) return "";
        List<String> conditions = new ArrayList<>();
        for (String situacao : situacoes) switch (situacao.toUpperCase(Locale.ROOT)) {
            case "ABERTOS" -> conditions.add("(coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false and coalesce(os.aprovado_cliente,false)=false)");
            case "AUTORIZADOS" -> conditions.add("(coalesce(os.aprovado_cliente,false)=true and coalesce(st.cancela_os,false)=false)");
            case "FECHADOS" -> conditions.add("(coalesce(st.finaliza_os,false)=true and coalesce(st.cancela_os,false)=false)");
            case "CANCELADOS" -> conditions.add("coalesce(st.cancela_os,false)=true");
            default -> throw new IllegalArgumentException("Situação inválida.");
        }
        return " and (" + String.join(" or ", conditions) + ") ";
    }

    private void validarSelecao(List<String> valores, List<String> permitidos, String campo) {
        if (valores != null && valores.stream().anyMatch(v -> !permitidos.contains(v.toUpperCase(Locale.ROOT)))) throw new IllegalArgumentException("Seleção de " + campo + " inválida.");
    }
}
