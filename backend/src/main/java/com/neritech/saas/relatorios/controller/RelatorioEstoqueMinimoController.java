package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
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
@RequestMapping("/v1/relatorios/estoque-minimo")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioEstoqueMinimoController {
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioEstoqueMinimoController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long id = TenantContext.getCurrentTenant();
        String nome = empresas.findById(id).map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia()).orElseThrow();
        return new Opcoes(id, nome);
    }

    @GetMapping
    public Resultado consultar(@RequestParam(defaultValue = "true") boolean incluirPecas,
            @RequestParam(defaultValue = "false") boolean incluirInsumos,
            @RequestParam(defaultValue = "false") boolean exibirNoMinimo,
            @RequestParam(defaultValue = "false") boolean exibirAbaixo,
            @RequestParam(defaultValue = "true") boolean itensAtivos,
            @RequestParam(defaultValue = "false") boolean itensInativos,
            @RequestParam(defaultValue = "true") boolean minimoMaiorZero,
            @RequestParam(defaultValue = "false") boolean minimoIgualZero,
            @RequestParam(defaultValue = "") String filtrarPor,
            @RequestParam(defaultValue = "") String valorFiltro,
            @RequestParam(required = false) List<Long> empresaIds) {
        return gerar(incluirPecas, incluirInsumos, exibirNoMinimo, exibirAbaixo, itensAtivos, itensInativos, minimoMaiorZero, minimoIgualZero, filtrarPor, valorFiltro, empresaIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam(defaultValue = "true") boolean incluirPecas,
            @RequestParam(defaultValue = "false") boolean incluirInsumos,
            @RequestParam(defaultValue = "false") boolean exibirNoMinimo,
            @RequestParam(defaultValue = "false") boolean exibirAbaixo,
            @RequestParam(defaultValue = "true") boolean itensAtivos,
            @RequestParam(defaultValue = "false") boolean itensInativos,
            @RequestParam(defaultValue = "true") boolean minimoMaiorZero,
            @RequestParam(defaultValue = "false") boolean minimoIgualZero,
            @RequestParam(defaultValue = "") String filtrarPor,
            @RequestParam(defaultValue = "") String valorFiltro,
            @RequestParam(required = false) List<Long> empresaIds) {
        Resultado resultado = gerar(incluirPecas, incluirInsumos, exibirNoMinimo, exibirAbaixo, itensAtivos, itensInativos, minimoMaiorZero, minimoIgualZero, filtrarPor, valorFiltro, empresaIds);
        Map<String, Object> p = new HashMap<>(); p.put("EMPRESA", resultado.empresa()); p.put("TOTAL", resultado.linhas().size());
        p.put("TOTAL_SALDO", resultado.linhas().stream().map(Linha::saldo).reduce(BigDecimal.ZERO, BigDecimal::add));
        byte[] pdf = jasper.gerarRelatorioPdf("estoque_minimo_relatorio", p, resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=estoque-minimo.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado gerar(boolean pecas, boolean insumos, boolean noMinimo, boolean abaixo, boolean ativos, boolean inativos,
            boolean minimoPositivo, boolean minimoZero, String filtroInformado, String valorInformado, List<Long> empresaIds) {
        long empresaId = TenantContext.getCurrentTenant();
        if (!pecas && !insumos) throw new IllegalArgumentException("Selecione Peças, Insumos ou ambos.");
        if (!noMinimo && !abaixo) throw new IllegalArgumentException("Selecione itens no estoque mínimo, abaixo dele ou ambos.");
        if (!ativos && !inativos) throw new IllegalArgumentException("Selecione itens ativos, inativos ou ambos.");
        if (!minimoPositivo && !minimoZero) throw new IllegalArgumentException("Selecione mínimo maior que zero, igual a zero ou ambos.");
        if (empresaIds != null && !empresaIds.isEmpty() && (empresaIds.size() != 1 || empresaIds.getFirst() != empresaId)) throw new IllegalArgumentException("Consulta limitada à empresa autenticada; autorização multiempresa não confirmada.");
        String filtro = filtroInformado == null ? "" : filtroInformado.toUpperCase(Locale.ROOT);
        String coluna;
        if (filtro.isBlank()) coluna = "''";
        else if (filtro.equals("DESCRICAO")) coluna = "p.nome";
        else if (filtro.equals("CODIGO")) coluna = "coalesce(p.codigo_interno,'')";
        else throw new IllegalArgumentException("Selecione um filtro de produto válido.");
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("empresa", empresaId).addValue("pecas", pecas).addValue("insumos", insumos)
                .addValue("noMinimo", noMinimo).addValue("abaixo", abaixo).addValue("ativos", ativos).addValue("inativos", inativos)
                .addValue("minimoPositivo", minimoPositivo).addValue("minimoZero", minimoZero)
                .addValue("valor", valorInformado == null ? "" : valorInformado.trim());
        String sql = """
            with saldo as (select empresa_id,produto_id,sum(coalesce(quantidade_atual,0)) as quantidade from estoques where empresa_id=:empresa group by empresa_id,produto_id)
            select p.id,p.nome as descricao,coalesce(p.codigo_interno,'') as codigo,coalesce(p.tipo_produto,'PECA') as tipo,
                   coalesce(s.quantidade,0) as saldo,coalesce(p.estoque_minimo,0) as minimo,
                   coalesce(p.estoque_minimo,0)-coalesce(s.quantidade,0) as diferenca,coalesce(p.ativo,false) as ativo
              from produtos p left join saldo s on s.empresa_id=p.empresa_id and s.produto_id=p.id
             where p.empresa_id=:empresa and ((:pecas and coalesce(p.tipo_produto,'PECA')='PECA') or (:insumos and p.tipo_produto='INSUMO'))
               and ((:noMinimo and coalesce(s.quantidade,0)=coalesce(p.estoque_minimo,0)) or (:abaixo and coalesce(s.quantidade,0)<coalesce(p.estoque_minimo,0)))
               and ((:ativos and p.ativo=true) or (:inativos and p.ativo=false))
               and ((:minimoPositivo and coalesce(p.estoque_minimo,0)>0) or (:minimoZero and coalesce(p.estoque_minimo,0)=0))
               and (%s='' or :valor='' or %s ilike '%%'||:valor||'%%')
             order by p.nome,p.id
            """.formatted(coluna, coluna);
        List<Linha> linhas = jdbc.query(sql, p, (r, n) -> new Linha(r.getLong("id"), r.getString("descricao"), r.getString("codigo"), r.getString("tipo"), r.getBigDecimal("saldo"), r.getBigDecimal("minimo"), r.getBigDecimal("diferenca"), r.getBoolean("ativo")));
        String nome = empresas.findById(empresaId).map(e -> e.getNomeFantasia() == null || e.getNomeFantasia().isBlank() ? e.getRazaoSocial() : e.getNomeFantasia()).orElseThrow();
        return new Resultado(nome, linhas);
    }

    public record Opcoes(Long empresaId, String empresaNome) {}
    public record Resultado(String empresa, List<Linha> linhas) {}
    public record Linha(Long id, String descricao, String codigo, String tipo, BigDecimal saldo, BigDecimal minimo, BigDecimal diferenca, boolean ativo) {
        Map<String, Object> paraMapa() { return Map.of("id",id,"descricao",descricao,"codigo",codigo,"tipo",tipo,"saldo",saldo,"minimo",minimo,"diferenca",diferenca,"ativo",ativo); }
    }
}
