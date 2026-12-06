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
@RequestMapping("/v1/relatorios/pecas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioPecasController {
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioPecasController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) { this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper; }

    @GetMapping("/opcoes") public Opcoes opcoes() {
        long e=TenantContext.getCurrentTenant();
        String nome=empresas.findById(e).map(x->x.getNomeFantasia()==null||x.getNomeFantasia().isBlank()?x.getRazaoSocial():x.getNomeFantasia()).orElseThrow();
        var p=Map.of("empresa",e);
        List<String> fabricantes=jdbc.query("select distinct trim(marca) nome from produtos where empresa_id=:empresa and coalesce(tipo_produto,'PECA')='PECA' and nullif(trim(marca),'') is not null order by 1",p,(r,n)->r.getString(1));
        List<Opcao> subgrupos=jdbc.query("select id,descricao from subgrupos_pecas where empresa_id=:empresa order by descricao,id",p,(r,n)->new Opcao(r.getLong("id"),r.getString("descricao")));
        return new Opcoes(e,nome,fabricantes,subgrupos);
    }

    @GetMapping public Resultado consultar(@RequestParam(defaultValue="") String descricao,@RequestParam(required=false) List<Long> subgrupoIds,
            @RequestParam(required=false) List<String> fabricantes,@RequestParam(defaultValue="DESCRICAO") String ordenarPor,
            @RequestParam(defaultValue="false") boolean ocultarEstoqueZerado,@RequestParam(defaultValue="false") boolean detalharPecas,
            @RequestParam(defaultValue="false") boolean exibirAplicacao,@RequestParam(defaultValue="false") boolean exibirCustoReal,
            @RequestParam(defaultValue="false") boolean exibirCfop,@RequestParam(required=false) String localizacaoDe,
            @RequestParam(required=false) String localizacaoAte,@RequestParam(required=false) List<Long> empresaIds) {
        return gerar(descricao,subgrupoIds,fabricantes,ordenarPor,ocultarEstoqueZerado,detalharPecas,exibirAplicacao,exibirCustoReal,exibirCfop,localizacaoDe,localizacaoAte,empresaIds);
    }

    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE) public ResponseEntity<byte[]> pdf(@RequestParam(defaultValue="") String descricao,@RequestParam(required=false) List<Long> subgrupoIds,
            @RequestParam(required=false) List<String> fabricantes,@RequestParam(defaultValue="DESCRICAO") String ordenarPor,
            @RequestParam(defaultValue="false") boolean ocultarEstoqueZerado,@RequestParam(defaultValue="false") boolean detalharPecas,
            @RequestParam(defaultValue="false") boolean exibirAplicacao,@RequestParam(defaultValue="false") boolean exibirCustoReal,
            @RequestParam(defaultValue="false") boolean exibirCfop,@RequestParam(required=false) String localizacaoDe,
            @RequestParam(required=false) String localizacaoAte,@RequestParam(required=false) List<Long> empresaIds) {
        Resultado r=gerar(descricao,subgrupoIds,fabricantes,ordenarPor,ocultarEstoqueZerado,detalharPecas,exibirAplicacao,exibirCustoReal,exibirCfop,localizacaoDe,localizacaoAte,empresaIds);
        Map<String,Object> params=new HashMap<>();params.put("EMPRESA",r.empresa());params.put("TOTAL",r.linhas().size());params.put("DETALHADO",detalharPecas);
        params.put("MOSTRAR_APLICACAO",exibirAplicacao);params.put("MOSTRAR_CUSTO_REAL",exibirCustoReal);params.put("MOSTRAR_CFOP",exibirCfop);
        byte[] pdf=jasper.gerarRelatorioPdf("pecas_relatorio",params,r.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=pecas.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado gerar(String descricao,List<Long> subgrupos,List<String> fabricantes,String ordenarInformado,boolean ocultarZero,
            boolean detalhar,boolean aplicacao,boolean custoReal,boolean cfop,String localDe,String localAte,List<Long> empresaIds) {
        long e=TenantContext.getCurrentTenant();
        if(empresaIds!=null&&!empresaIds.isEmpty()&&(empresaIds.size()!=1||empresaIds.getFirst()!=e))throw new IllegalArgumentException("Consulta limitada à empresa autenticada; autorização multiempresa não confirmada.");
        if(subgrupos!=null&&!subgrupos.isEmpty())throw new IllegalArgumentException("O produto não possui vínculo persistido com subgrupos_pecas; o filtro requer relação de domínio definida.");
        String ordenar=ordenarInformado.toUpperCase(Locale.ROOT);String ordem=switch(ordenar){case "CODIGO","CODIGO_INTERNO"->"p.codigo_interno, p.nome";case "LOCALIZACAO"->"coalesce(es.localizacao,''),p.nome";case "DESCRICAO"->"p.nome,p.id";default->throw new IllegalArgumentException("Ordenação inválida.");};
        var p=new MapSqlParameterSource().addValue("empresa",e).addValue("descricao",descricao==null?"":descricao.trim()).addValue("fabricantes",fabricantes==null?List.of():fabricantes)
                .addValue("ocultarZero",ocultarZero).addValue("localDe",localDe==null?"":localDe.trim()).addValue("localAte",localAte==null?"":localAte.trim());
        String filtroMarca=fabricantes==null||fabricantes.isEmpty()?"":"and coalesce(trim(p.marca),'') in (:fabricantes)";
        String sql="""
            select p.id as produto_id,p.nome as descricao,p.codigo_interno as codigo,p.codigo_fabricante as codigo_fabricante,coalesce(trim(p.marca),'') as fabricante,
                   coalesce(es.localizacao,'') as localizacao,coalesce(es.quantidade_atual,0) as saldo,coalesce(p.preco_custo,0) as preco_custo,
                   coalesce(es.custo_real,0) as custo_real,coalesce(p.preco_venda,0) as preco_venda,coalesce(p.aplicacao,'') as aplicacao,
                   coalesce(pf.cfop,'') as cfop,coalesce(p.ativo,false) as ativo
              from produtos p left join estoques es on es.empresa_id=p.empresa_id and es.produto_id=p.id
              left join produtos_fiscais pf on pf.empresa_id=p.empresa_id and pf.produto_id=p.id
             where p.empresa_id=:empresa and coalesce(p.tipo_produto,'PECA')='PECA' and p.nome ilike '%%'||:descricao||'%%'
               and (not :ocultarZero or coalesce(es.quantidade_atual,0)<>0)
               and (:localDe='' or coalesce(es.localizacao,'')>=:localDe) and (:localAte='' or coalesce(es.localizacao,'')<=:localAte)
               %s
             order by %s
            """.formatted(filtroMarca,ordem);
        List<Linha> linhas=jdbc.query(sql,p,(r,n)->new Linha(r.getLong("produto_id"),r.getString("descricao"),r.getString("codigo"),r.getString("codigo_fabricante"),r.getString("fabricante"),r.getString("localizacao"),r.getBigDecimal("saldo"),r.getBigDecimal("preco_custo"),r.getBigDecimal("custo_real"),r.getBigDecimal("preco_venda"),r.getString("aplicacao"),r.getString("cfop"),r.getBoolean("ativo")));
        String nome=empresas.findById(e).map(x->x.getNomeFantasia()==null||x.getNomeFantasia().isBlank()?x.getRazaoSocial():x.getNomeFantasia()).orElseThrow();
        return new Resultado(nome,linhas);
    }

    public record Opcao(Long id,String nome){} public record Opcoes(Long empresaId,String empresaNome,List<String> fabricantes,List<Opcao> subgrupos){} public record Resultado(String empresa,List<Linha> linhas){}
    public record Linha(Long produtoId,String descricao,String codigo,String codigoFabricante,String fabricante,String localizacao,BigDecimal saldo,BigDecimal precoCusto,BigDecimal custoReal,BigDecimal precoVenda,String aplicacao,String cfop,boolean ativo){
        Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("produtoId",produtoId);m.put("descricao",descricao);m.put("codigo",codigo);m.put("codigoFabricante",codigoFabricante);m.put("fabricante",fabricante);m.put("localizacao",localizacao);m.put("saldo",saldo);m.put("precoCusto",precoCusto);m.put("custoReal",custoReal);m.put("precoVenda",precoVenda);m.put("aplicacao",aplicacao);m.put("cfop",cfop);m.put("ativo",ativo);return m;}
    }
}
