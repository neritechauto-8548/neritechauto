package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.HashMap;
import java.util.List;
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

@RestController @RequestMapping("/v1/relatorios/grupos-pecas") @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioGruposPecasController {
    private final NamedParameterJdbcTemplate jdbc;private final JasperRelatorioService jasper;
    public RelatorioGruposPecasController(NamedParameterJdbcTemplate jdbc,JasperRelatorioService jasper){this.jdbc=jdbc;this.jasper=jasper;}
    @GetMapping("/opcoes")public Opcoes opcoes(){long e=TenantContext.getCurrentTenant();var p=Map.of("empresa",e);List<Area>areas=jdbc.query("select id,descricao from departamentos_contabio where empresa_id=:empresa order by lower(descricao),id",p,(r,n)->new Area(r.getLong("id"),r.getString("descricao")));return new Opcoes(areas);}
    @GetMapping public Resultado consultar(@RequestParam(defaultValue="")String descricao,@RequestParam(defaultValue="true")boolean ativos,@RequestParam(defaultValue="false")boolean inativos,@RequestParam(required=false)Long areaId){return gerar(descricao,ativos,inativos,areaId);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)public ResponseEntity<byte[]>pdf(@RequestParam(defaultValue="")String descricao,@RequestParam(defaultValue="true")boolean ativos,@RequestParam(defaultValue="false")boolean inativos,@RequestParam(required=false)Long areaId){Resultado r=gerar(descricao,ativos,inativos,areaId);Map<String,Object>p=new HashMap<>();p.put("TOTAL",r.linhas().size());byte[]b=jasper.gerarRelatorioPdf("grupos_pecas_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=grupos-pecas.pdf").contentType(MediaType.APPLICATION_PDF).body(b);}
    private Resultado gerar(String busca,boolean ativos,boolean inativos,Long area){if(!ativos&&!inativos)throw new IllegalArgumentException("Selecione grupos ativos, inativos ou ambos.");long e=TenantContext.getCurrentTenant();var p=new MapSqlParameterSource().addValue("empresa",e).addValue("busca",busca==null?"":busca.trim()).addValue("ativos",ativos).addValue("inativos",inativos).addValue("area",area);String sql="""
        select g.id as grupo_id,g.descricao as grupo,a.descricao as area,g.ativo as ativo,'GRUPO' as nivel,'' as subgrupo,g.id as ordem_grupo,0 as ordem_nivel
          from grupos_pecas g join departamentos_contabio a on a.id=g.area_id and a.empresa_id=g.empresa_id
         where g.empresa_id=:empresa and (:area is null or g.area_id=:area) and ((:ativos and g.ativo=true) or (:inativos and g.ativo=false))
           and (:busca='' or g.descricao ilike '%'||:busca||'%')
        union all
        select g.id as grupo_id,g.descricao as grupo,a.descricao as area,g.ativo as ativo,'SUBGRUPO' as nivel,s.descricao as subgrupo,g.id as ordem_grupo,1 as ordem_nivel
          from subgrupos_pecas s join grupos_pecas g on g.id=s.grupo_id and g.empresa_id=s.empresa_id
          join departamentos_contabio a on a.id=g.area_id and a.empresa_id=g.empresa_id
         where g.empresa_id=:empresa and (:area is null or g.area_id=:area) and ((:ativos and g.ativo=true) or (:inativos and g.ativo=false))
           and (:busca='' or g.descricao ilike '%'||:busca||'%' or s.descricao ilike '%'||:busca||'%')
         order by grupo,ordem_nivel,subgrupo
        """;List<Linha>linhas=jdbc.query(sql,p,(r,n)->new Linha(r.getLong("grupo_id"),r.getString("grupo"),r.getString("subgrupo"),r.getString("area"),r.getString("nivel"),r.getBoolean("ativo")));return new Resultado(linhas);}
    public record Area(Long id,String descricao){}public record Opcoes(List<Area>areas){}public record Resultado(List<Linha>linhas){}public record Linha(Long grupoId,String grupo,String subgrupo,String area,String nivel,boolean ativo){Map<String,Object>paraMapa(){Map<String,Object>m=new HashMap<>();m.put("grupoId",grupoId);m.put("grupo",grupo);m.put("subgrupo",subgrupo);m.put("area",area);m.put("nivel",nivel);m.put("situacao",nivel.equals("SUBGRUPO")?"—":ativo?"Ativo":"Inativo");return m;}}
}
