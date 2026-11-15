package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/v1/relatorios/entrega-materiais")
@PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','OS_EDITAR','perm_relatorio_visualizar_relatorios')")
public class RelatorioEntregaMateriaisController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioEntregaMateriaisController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        String empresa = empresas.findById(empresaId)
                .map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia())
                .orElseThrow();
        var params = Map.of("empresa", empresaId);
        List<String> funcionarios = jdbc.query("select distinct trim(recebido_por) nome from entregas_materiais where empresa_id=:empresa and nullif(trim(recebido_por),'') is not null order by 1", params, (r, n) -> r.getString("nome"));
        List<String> estoquistas = jdbc.query("select distinct trim(entregue_por) nome from entregas_materiais where empresa_id=:empresa and nullif(trim(entregue_por),'') is not null order by 1", params, (r, n) -> r.getString("nome"));
        return new Opcoes(empresaId, empresa, funcionarios, estoquistas);
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "ENTREGA") String modelo,
            @RequestParam(defaultValue = "FUNCIONARIO") String tipoResponsavel,
            @RequestParam(defaultValue = "FUNCIONARIO") String agrupamento,
            @RequestParam(defaultValue = "false") boolean exibirFuncionario,
            @RequestParam(required = false) String numeroOs,
            @RequestParam(required = false) List<String> funcionarios,
            @RequestParam(required = false) List<String> estoquistas) {
        return gerar(dataInicio, dataFim, modelo, tipoResponsavel, agrupamento, exibirFuncionario, numeroOs, funcionarios, estoquistas);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "ENTREGA") String modelo,
            @RequestParam(defaultValue = "FUNCIONARIO") String tipoResponsavel,
            @RequestParam(defaultValue = "FUNCIONARIO") String agrupamento,
            @RequestParam(defaultValue = "false") boolean exibirFuncionario,
            @RequestParam(required = false) String numeroOs,
            @RequestParam(required = false) List<String> funcionarios,
            @RequestParam(required = false) List<String> estoquistas) {
        Resultado resultado = gerar(dataInicio, dataFim, modelo, tipoResponsavel, agrupamento, exibirFuncionario, numeroOs, funcionarios, estoquistas);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("PERIODO", dataInicio.format(DATA) + " até " + dataFim.format(DATA));
        parametros.put("TITULO", resultado.titulo());
        parametros.put("AGRUPAMENTO", resultado.agrupamento());
        parametros.put("TOTAL_ITENS", resultado.linhas().size());
        parametros.put("TOTAL_QUANTIDADE", resultado.linhas().stream().map(Linha::quantidade).reduce(BigDecimal.ZERO, BigDecimal::add));
        byte[] arquivo = jasper.gerarRelatorioPdf("entrega_materiais_relatorio", parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=entrega-materiais-relatorio.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado gerar(LocalDate inicio, LocalDate fim, String modeloInformado, String tipoInformado,
            String agrupamentoInformado, boolean exibirFuncionario, String numeroOs,
            List<String> funcionarios, List<String> estoquistas) {
        long empresaId = TenantContext.getCurrentTenant();
        if (inicio == null || fim == null || fim.isBefore(inicio)) throw new IllegalArgumentException("Informe um período válido.");
        String modelo = modeloInformado.toUpperCase(Locale.ROOT);
        String tipo = tipoInformado.toUpperCase(Locale.ROOT);
        String agrupamento = agrupamentoInformado.toUpperCase(Locale.ROOT);
        if (!List.of("ENTREGA", "DEVOLUCAO", "FUNCIONARIO_INSUMOS").contains(modelo)) throw new IllegalArgumentException("Selecione um modelo válido.");
        if (!List.of("FUNCIONARIO", "ESTOQUISTA").contains(tipo)) throw new IllegalArgumentException("Selecione Funcionário ou Estoquista.");
        if (!List.of("FUNCIONARIO", "DATA").contains(agrupamento)) throw new IllegalArgumentException("Selecione o agrupamento por funcionário ou data.");
        if (funcionarios != null && !funcionarios.isEmpty() && tipo.equals("ESTOQUISTA")) throw new IllegalArgumentException("Selecione o filtro de estoquistas para o tipo Estoquista.");
        if (estoquistas != null && !estoquistas.isEmpty() && tipo.equals("FUNCIONARIO")) throw new IllegalArgumentException("Selecione o filtro de funcionários para o tipo Funcionário.");

        String responsavelFiltro = tipo.equals("FUNCIONARIO") ? "e.recebido_por" : "e.entregue_por";
        List<String> selecionados = tipo.equals("FUNCIONARIO") ? funcionarios : estoquistas;
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("empresa", empresaId).addValue("inicio", inicio)
                .addValue("fim", fim).addValue("os", numeroOs == null ? "" : numeroOs.trim())
                .addValue("exibirFuncionario", exibirFuncionario);
        String filtroNomes = "";
        if (selecionados != null && !selecionados.isEmpty()) {
            p.addValue("selecionados", selecionados);
            filtroNomes = " and " + responsavelFiltro + " in (:selecionados)";
        }
        String modeloSql;
        String titulo;
        if (modelo.equals("ENTREGA")) { modeloSql = "e.tipo='ENTREGA'"; titulo = "Entrega de materiais"; }
        else if (modelo.equals("DEVOLUCAO")) { modeloSql = "e.tipo='DEVOLUCAO'"; titulo = "Devolução de materiais"; }
        else { modeloSql = "i.tipo_produto='INSUMO'"; titulo = "Funcionário x insumos"; }
        String expressaoAgrupamento = agrupamento.equals("DATA") ? "e.data_operacao::text" : responsavelFiltro;
        String query;
        if (modelo.equals("FUNCIONARIO_INSUMOS")) {
            String dataAgrupada = agrupamento.equals("DATA") ? "e.data_operacao" : "min(e.data_operacao)";
            String dimensaoData = agrupamento.equals("DATA") ? "e.data_operacao, " : "";
            query = """
                select min(e.id) as operacao_id, %s as data, 'CONSUMO LÍQUIDO' as operacao,
                       case when :exibirFuncionario then e.recebido_por else '' end as funcionario,
                       e.entregue_por as estoquista, %s as agrupado_por,
                       string_agg(distinct nullif(i.numero_os,''), ', ' order by nullif(i.numero_os,'')) as numero_os,
                       i.tipo_produto, i.codigo_interno, i.descricao,
                       sum(case when e.tipo='DEVOLUCAO' then -i.quantidade else i.quantidade end) as quantidade,
                       i.valor_unitario,
                       sum(case when e.tipo='DEVOLUCAO' then -i.quantidade else i.quantidade end)*i.valor_unitario as valor_total
                  from itens_entregas_materiais i join entregas_materiais e on e.id=i.entrega_id
                 where e.empresa_id=:empresa and e.data_operacao between :inicio and :fim
                   and (%s) and (:os='' or coalesce(i.numero_os,'') ilike '%%'||:os||'%%')%s
                 group by %s e.recebido_por,e.entregue_por,i.tipo_produto,i.codigo_interno,i.descricao,i.valor_unitario
                 order by data, agrupado_por, i.descricao
                """.formatted(dataAgrupada, expressaoAgrupamento, modeloSql, filtroNomes, dimensaoData + responsavelFiltro);
        } else {
            query = """
                select e.id as operacao_id, e.data_operacao as data, e.tipo as operacao,
                       case when :exibirFuncionario then e.recebido_por else '' end as funcionario,
                       e.entregue_por as estoquista, %s as agrupado_por,
                       i.numero_os, i.tipo_produto, i.codigo_interno, i.descricao,
                       i.quantidade, i.valor_unitario, i.quantidade*i.valor_unitario as valor_total
                  from itens_entregas_materiais i join entregas_materiais e on e.id=i.entrega_id
                 where e.empresa_id=:empresa and e.data_operacao between :inicio and :fim
                   and (%s) and (:os='' or coalesce(i.numero_os,'') ilike '%%'||:os||'%%')%s
                 order by e.data_operacao, agrupado_por, i.numero_os, i.descricao, e.id
                """.formatted(expressaoAgrupamento, modeloSql, filtroNomes);
        }
        List<Linha> linhas = jdbc.query(query, p, (r, n) -> new Linha(r.getLong("operacao_id"), r.getDate("data").toLocalDate(), r.getString("operacao"),
                r.getString("funcionario"), r.getString("estoquista"), r.getString("agrupado_por"), r.getString("numero_os"), r.getString("tipo_produto"),
                r.getString("codigo_interno"), r.getString("descricao"), r.getBigDecimal("quantidade"), r.getBigDecimal("valor_unitario"), r.getBigDecimal("valor_total")));
        String nome = empresas.findById(empresaId).map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia()).orElseThrow();
        return new Resultado(nome, titulo, agrupamento, linhas);
    }

    public record Opcoes(Long empresaId, String empresaNome, List<String> funcionarios, List<String> estoquistas) {}
    public record Resultado(String empresa, String titulo, String agrupamento, List<Linha> linhas) {}
    public record Linha(Long operacaoId, LocalDate data, String operacao, String funcionario, String estoquista,
            String agrupadoPor, String numeroOs, String tipoProduto, String codigo, String descricao,
            BigDecimal quantidade, BigDecimal valorUnitario, BigDecimal valorTotal) {
        Map<String, Object> paraMapa() {
            Map<String, Object> m = new HashMap<>();
            m.put("operacaoId", operacaoId); m.put("data", data == null ? "" : data.format(DATA)); m.put("operacao", operacao);
            m.put("funcionario", funcionario); m.put("estoquista", estoquista); m.put("agrupadoPor", agrupadoPor);
            m.put("numeroOs", numeroOs); m.put("tipoProduto", tipoProduto); m.put("codigo", codigo); m.put("descricao", descricao);
            m.put("quantidade", quantidade); m.put("valorUnitario", valorUnitario); m.put("valorTotal", valorTotal);
            return m;
        }
    }
}
