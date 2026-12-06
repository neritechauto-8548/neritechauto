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
@RequestMapping("/v1/relatorios/estoque-consolidado")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioEstoqueConsolidadoController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioEstoqueConsolidadoController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        String nome = empresas.findById(empresaId).map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia()).orElseThrow();
        return new Opcoes(empresaId, nome);
    }

    @GetMapping
    public Resultado consultar(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "ANALITICO") String nivel,
            @RequestParam(defaultValue = "true") boolean incluirPecas,
            @RequestParam(defaultValue = "false") boolean incluirInsumos,
            @RequestParam(defaultValue = "false") boolean ocultarEstoqueZero,
            @RequestParam(defaultValue = "true") boolean ocultarInventarioCorrecao,
            @RequestParam(defaultValue = "false") boolean ocultarInativos,
            @RequestParam(defaultValue = "DESCRICAO") String filtrarPor,
            @RequestParam(required = false) String valorInicial,
            @RequestParam(required = false) String valorFinal,
            @RequestParam(required = false) List<Long> empresaIds) {
        return gerar(dataInicio, dataFim, nivel, incluirPecas, incluirInsumos, ocultarEstoqueZero, ocultarInventarioCorrecao, ocultarInativos, filtrarPor, valorInicial, valorFinal, empresaIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "ANALITICO") String nivel,
            @RequestParam(defaultValue = "true") boolean incluirPecas,
            @RequestParam(defaultValue = "false") boolean incluirInsumos,
            @RequestParam(defaultValue = "false") boolean ocultarEstoqueZero,
            @RequestParam(defaultValue = "true") boolean ocultarInventarioCorrecao,
            @RequestParam(defaultValue = "false") boolean ocultarInativos,
            @RequestParam(defaultValue = "DESCRICAO") String filtrarPor,
            @RequestParam(required = false) String valorInicial,
            @RequestParam(required = false) String valorFinal,
            @RequestParam(required = false) List<Long> empresaIds) {
        Resultado resultado = gerar(dataInicio, dataFim, nivel, incluirPecas, incluirInsumos, ocultarEstoqueZero, ocultarInventarioCorrecao, ocultarInativos, filtrarPor, valorInicial, valorFinal, empresaIds);
        Map<String, Object> params = new HashMap<>();
        params.put("EMPRESA", resultado.empresa()); params.put("PERIODO", dataInicio.format(DATA) + " até " + dataFim.format(DATA));
        params.put("NIVEL", resultado.nivel()); params.put("TOTAL_PRODUTOS", resultado.linhas().size());
        params.put("TOTAL_QUANTIDADE", resultado.linhas().stream().map(Linha::quantidadeAtual).reduce(BigDecimal.ZERO, BigDecimal::add));
        byte[] arquivo = jasper.gerarRelatorioPdf("estoque_consolidado_relatorio", params, resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=estoque-consolidado.pdf").contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado gerar(LocalDate inicio, LocalDate fim, String nivelInformado, boolean pecas, boolean insumos,
            boolean ocultarZero, boolean ocultarInventarioCorrecao, boolean ocultarInativos, String filtrarPorInformado,
            String inicial, String finalValor, List<Long> empresasSelecionadas) {
        long empresaId = TenantContext.getCurrentTenant();
        if (inicio == null || fim == null || fim.isBefore(inicio)) throw new IllegalArgumentException("Informe um período válido.");
        if (!pecas && !insumos) throw new IllegalArgumentException("Selecione Peças, Insumos ou ambos.");
        if (empresasSelecionadas != null && !empresasSelecionadas.isEmpty() && (empresasSelecionadas.size() != 1 || empresasSelecionadas.getFirst() != empresaId)) throw new IllegalArgumentException("Consulta limitada à empresa autenticada; autorização multiempresa não confirmada.");
        String nivel = nivelInformado.toUpperCase(Locale.ROOT);
        if (!List.of("ANALITICO", "SINTETICO").contains(nivel)) throw new IllegalArgumentException("Selecione Analítico ou Sintético.");
        String filtrarPor = filtrarPorInformado.toUpperCase(Locale.ROOT);
        if (!List.of("DESCRICAO", "CODIGO").contains(filtrarPor)) throw new IllegalArgumentException("Filtro disponível por descrição ou código.");
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("empresa", empresaId).addValue("inicio", inicio).addValue("fim", fim)
                .addValue("pecas", pecas).addValue("insumos", insumos).addValue("ocultarZero", ocultarZero)
                .addValue("ocultarInativos", ocultarInativos).addValue("ocultarInventarioCorrecao", ocultarInventarioCorrecao)
                .addValue("inicial", inicial == null ? "" : inicial.trim()).addValue("finalValor", finalValor == null ? "" : finalValor.trim());
        String expressaoFiltro = filtrarPor.equals("CODIGO") ? "coalesce(p.codigo_interno,'')" : "coalesce(p.nome,'')";
        String exclusaoMovimento = ocultarInventarioCorrecao ? "and m.tipo_movimentacao not in ('INVENTARIO','AJUSTE')" : "";
        String select;
        String ordem;
        if (nivel.equals("ANALITICO")) {
            select = "select m.id as id, m.data_movimentacao::date as data, coalesce(m.tipo_movimentacao,'') as movimento, p.id as produto_id, p.nome as descricao, p.codigo_interno as codigo, coalesce(p.tipo_produto,'PECA') as tipo_produto, coalesce(es.quantidade_atual,0) as quantidade_atual, coalesce(p.preco_custo,0) as preco_custo, coalesce(p.preco_venda,0) as preco_venda, coalesce(m.quantidade,0) as quantidade_movimento, coalesce(m.valor_total,m.quantidade*coalesce(m.valor_unitario,0),0) as valor_movimento, coalesce(p.ativo,false) as ativo";
            ordem = "order by p.nome, m.data_movimentacao, m.id";
        } else {
            select = "select p.id as id, null::date as data, 'CONSOLIDADO' as movimento, p.id as produto_id, p.nome as descricao, p.codigo_interno as codigo, coalesce(p.tipo_produto,'PECA') as tipo_produto, coalesce(es.quantidade_atual,0) as quantidade_atual, coalesce(p.preco_custo,0) as preco_custo, coalesce(p.preco_venda,0) as preco_venda, coalesce(mov.quantidade_movimento,0) as quantidade_movimento, coalesce(mov.valor_movimento,0) as valor_movimento, coalesce(p.ativo,false) as ativo";
            ordem = "order by p.nome, p.id";
        }
        String query = nivel.equals("ANALITICO") ? """
            with saldo as (select empresa_id,produto_id,sum(coalesce(quantidade_atual,0)) quantidade_atual from estoques where empresa_id=:empresa group by empresa_id,produto_id)
            %s from produtos p left join saldo es on es.empresa_id=p.empresa_id and es.produto_id=p.id
              left join movimentacoes_estoque m on m.empresa_id=p.empresa_id and m.produto_id=p.id and m.data_movimentacao::date between :inicio and :fim %s
             where p.empresa_id=:empresa and ((:pecas and coalesce(p.tipo_produto,'PECA')='PECA') or (:insumos and p.tipo_produto='INSUMO'))
               and (not :ocultarInativos or p.ativo=true) and (not :ocultarZero or coalesce(es.quantidade_atual,0)<>0)
               and (:inicial='' or %s >= :inicial) and (:finalValor='' or %s <= :finalValor)
             %s
            """.formatted(select, exclusaoMovimento, expressaoFiltro, expressaoFiltro, ordem) : """
            with saldo as (select empresa_id,produto_id,sum(coalesce(quantidade_atual,0)) quantidade_atual from estoques where empresa_id=:empresa group by empresa_id,produto_id), movimentos as (
              select m.produto_id, sum(m.quantidade) quantidade_movimento, sum(coalesce(m.valor_total,m.quantidade*coalesce(m.valor_unitario,0),0)) valor_movimento
                from movimentacoes_estoque m where m.empresa_id=:empresa and m.data_movimentacao::date between :inicio and :fim %s group by m.produto_id
            )
            %s from produtos p left join saldo es on es.empresa_id=p.empresa_id and es.produto_id=p.id
              left join movimentos mov on mov.produto_id=p.id
             where p.empresa_id=:empresa and ((:pecas and coalesce(p.tipo_produto,'PECA')='PECA') or (:insumos and p.tipo_produto='INSUMO'))
               and (not :ocultarInativos or p.ativo=true) and (not :ocultarZero or coalesce(es.quantidade_atual,0)<>0)
               and (:inicial='' or %s >= :inicial) and (:finalValor='' or %s <= :finalValor)
             %s
            """.formatted(exclusaoMovimento, select, expressaoFiltro, expressaoFiltro, ordem);
        List<Linha> linhas = jdbc.query(query, p, (r, n) -> {
            java.sql.Date data = r.getDate("data");
            return new Linha(r.getLong("id"), data == null ? "" : data.toLocalDate().format(DATA), r.getString("movimento"), r.getLong("produto_id"),
                    r.getString("descricao"), r.getString("codigo"), r.getString("tipo_produto"), r.getBigDecimal("quantidade_atual"),
                    r.getBigDecimal("preco_custo"), r.getBigDecimal("preco_venda"), r.getBigDecimal("quantidade_movimento"), r.getBigDecimal("valor_movimento"), r.getBoolean("ativo"));
        });
        String empresa = empresas.findById(empresaId).map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia()).orElseThrow();
        return new Resultado(empresa, nivel, linhas);
    }

    public record Opcoes(Long empresaId, String empresaNome) {}
    public record Resultado(String empresa, String nivel, List<Linha> linhas) {}
    public record Linha(Long id, String data, String movimento, Long produtoId, String descricao, String codigo, String tipoProduto,
            BigDecimal quantidadeAtual, BigDecimal precoCusto, BigDecimal precoVenda, BigDecimal quantidadeMovimento, BigDecimal valorMovimento, boolean ativo) {
        Map<String, Object> paraMapa() {
            Map<String, Object> m = new HashMap<>(); m.put("id", id); m.put("data", data); m.put("movimento", movimento); m.put("produtoId", produtoId);
            m.put("descricao", descricao); m.put("codigo", codigo); m.put("tipoProduto", tipoProduto); m.put("quantidadeAtual", quantidadeAtual);
            m.put("precoCusto", precoCusto); m.put("precoVenda", precoVenda); m.put("quantidadeMovimento", quantidadeMovimento); m.put("valorMovimento", valorMovimento); m.put("ativo", ativo); return m;
        }
    }
}
