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
@RequestMapping("/v1/relatorios/insumos")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioInsumosController {
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioInsumosController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}
    @GetMapping("/opcoes") public Opcoes opcoes(){long e=TenantContext.getCurrentTenant();String nome=empresas.findById(e).map(x->x.getNomeFantasia()==null||x.getNomeFantasia().isBlank()?x.getRazaoSocial():x.getNomeFantasia()).orElseThrow();var p=Map.of("empresa",e);List<String>fabricantes=jdbc.query("select distinct trim(marca) from produtos where empresa_id=:empresa and tipo_produto='INSUMO' and nullif(trim(marca),'') is not null order by 1",p,(r,n)->r.getString(1));List<Opcao>subgrupos=jdbc.query("select id,descricao from subgrupos_pecas where empresa_id=:empresa order by descricao,id",p,(r,n)->new Opcao(r.getLong(1),r.getString(2)));return new Opcoes(e,nome,fabricantes,subgrupos);}
    @GetMapping public Resultado consultar(@RequestParam(defaultValue="")String descricaoDe,@RequestParam(defaultValue="")String descricaoAte,@RequestParam(defaultValue="DESCRICAO")String ordenarPor,@RequestParam(required=false)List<Long>subgrupoIds,@RequestParam(required=false)List<String>fabricantes,@RequestParam(defaultValue="")String localizacaoDe,@RequestParam(defaultValue="")String localizacaoAte,@RequestParam(required=false)List<Long>empresaIds){return gerar(descricaoDe,descricaoAte,ordenarPor,subgrupoIds,fabricantes,localizacaoDe,localizacaoAte,empresaIds);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)public ResponseEntity<byte[]>pdf(@RequestParam(defaultValue="")String descricaoDe,@RequestParam(defaultValue="")String descricaoAte,@RequestParam(defaultValue="DESCRICAO")String ordenarPor,@RequestParam(required=false)List<Long>subgrupoIds,@RequestParam(required=false)List<String>fabricantes,@RequestParam(defaultValue="")String localizacaoDe,@RequestParam(defaultValue="")String localizacaoAte,@RequestParam(required=false)List<Long>empresaIds){Resultado r=gerar(descricaoDe,descricaoAte,ordenarPor,subgrupoIds,fabricantes,localizacaoDe,localizacaoAte,empresaIds);Map<String,Object>p=new HashMap<>();p.put("EMPRESA",r.empresa());p.put("TOTAL",r.linhas().size());p.put("TOTAL_SALDO",r.linhas().stream().map(Linha::saldo).reduce(BigDecimal.ZERO,BigDecimal::add));byte[]b=jasper.gerarRelatorioPdf("insumos_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=insumos.pdf").contentType(MediaType.APPLICATION_PDF).body(b);}
    private Resultado gerar(String descDe,String descAte,String ordenarInformado,List<Long>subgrupos,List<String>fabricantes,String locDe,String locAte,List<Long>empresaIds){long e=TenantContext.getCurrentTenant();if(empresaIds!=null&&!empresaIds.isEmpty()&&(empresaIds.size()!=1||empresaIds.getFirst()!=e))throw new IllegalArgumentException("Consulta limitada à empresa autenticada; autorização multiempresa não confirmada.");if(subgrupos!=null&&!subgrupos.isEmpty())throw new IllegalArgumentException("Insumos não possuem vínculo persistido com subgrupos_pecas; o filtro depende de relação de domínio definida.");String ordenar=ordenarInformado.toUpperCase(Locale.ROOT);String ordem=switch(ordenar){case "CODIGO","CODIGO_INTERNO"->"p.codigo_interno,p.nome";case "DESCRICAO"->"p.nome,p.id";default->throw new IllegalArgumentException("Ordenação inválida.");};var p=new MapSqlParameterSource().addValue("empresa",e).addValue("descricaoDe",descDe==null?"":descDe.trim()).addValue("descricaoAte",descAte==null?"":descAte.trim()).addValue("localDe",locDe==null?"":locDe.trim()).addValue("localAte",locAte==null?"":locAte.trim());String filtro=fabricantes==null||fabricantes.isEmpty()?"":"and coalesce(p.marca,'') in (:fabricantes)";if(fabricantes!=null&&!fabricantes.isEmpty())p.addValue("fabricantes",fabricantes);String sql="""
        with saldo as(select empresa_id,produto_id,localizacao,sum(coalesce(quantidade_atual,0)) quantidade from estoques where empresa_id=:empresa group by empresa_id,produto_id,localizacao)
        select p.id produto_id,p.nome descricao,p.codigo_interno codigo,coalesce(p.marca,'') fabricante,coalesce(es.localizacao,'') localizacao,coalesce(es.quantidade,0) saldo
          from produtos p left join saldo es on es.empresa_id=p.empresa_id and es.produto_id=p.id
         where p.empresa_id=:empresa and p.tipo_produto='INSUMO'
           and (:descricaoDe='' or p.nome>=:descricaoDe) and (:descricaoAte='' or p.nome<=:descricaoAte)
           and (:localDe='' or coalesce(es.localizacao,'')>=:localDe) and (:localAte='' or coalesce(es.localizacao,'')<=:localAte) %s
         order by %s
        """.formatted(filtro,ordem);List<Linha>linhas=jdbc.query(sql,p,(r,n)->new Linha(r.getLong("produto_id"),r.getString("descricao"),r.getString("codigo"),r.getString("fabricante"),r.getString("localizacao"),r.getBigDecimal("saldo")));String nome=empresas.findById(e).map(x->x.getNomeFantasia()==null||x.getNomeFantasia().isBlank()?x.getRazaoSocial():x.getNomeFantasia()).orElseThrow();return new Resultado(nome,linhas);}
    public record Opcao(Long id,String nome){}public record Opcoes(Long empresaId,String empresaNome,List<String>fabricantes,List<Opcao>subgrupos){}public record Resultado(String empresa,List<Linha>linhas){}
    public record Linha(Long produtoId,String descricao,String codigo,String fabricante,String localizacao,BigDecimal saldo){Map<String,Object>paraMapa(){Map<String,Object>m=new HashMap<>();m.put("produtoId",produtoId);m.put("descricao",descricao);m.put("codigo",codigo);m.put("fabricante",fabricante);m.put("localizacao",localizacao);m.put("saldo",saldo);return m;}}
}
