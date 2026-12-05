package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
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

@RestController
@RequestMapping("/v1/relatorios/areas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioAreasController {
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;
    public RelatorioAreasController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) { this.jdbc=jdbc; this.empresas=empresas; this.jasper=jasper; }

    @GetMapping public Resultado consultar(@RequestParam(required=false) String descricao,
            @RequestParam(defaultValue="TODAS") String situacaoAreas, @RequestParam(defaultValue="TODAS") String situacaoSubareas) {
        return consultarInterno(descricao, situacaoAreas, situacaoSubareas);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam(required=false) String descricao,
            @RequestParam(defaultValue="TODAS") String situacaoAreas, @RequestParam(defaultValue="TODAS") String situacaoSubareas) {
        Resultado r=consultarInterno(descricao,situacaoAreas,situacaoSubareas);
        Map<String,Object> p=new HashMap<>();p.put("EMPRESA",r.empresa());p.put("TOTAL_AREAS",r.totalAreas());p.put("TOTAL_SUBAREAS",r.totalSubareas());
        boolean semDados=r.linhas().isEmpty();
        p.put("SEM_DADOS",semDados);
        List<Map<String,Object>> linhas=r.linhas().stream().map(Linha::paraMapa).toList();
        if(semDados)linhas=List.of(Map.of("area","","situacaoArea","","subarea","","situacaoSubarea",""));
        byte[] arquivo=jasper.gerarRelatorioPdf("areas_relatorio",p,linhas);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=areas.pdf").contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado consultarInterno(String descricao,String situacaoAreas,String situacaoSubareas) {
        String areas=normalizarSituacao(situacaoAreas);String subareas=normalizarSituacao(situacaoSubareas);long empresa=TenantContext.getCurrentTenant();
        var p=new MapSqlParameterSource().addValue("empresa",empresa);
        StringBuilder where=new StringBuilder(" where a.empresa_id=:empresa");
        if(descricao!=null&&!descricao.isBlank()){where.append(" and lower(a.descricao) like :descricao");p.addValue("descricao","%"+descricao.trim().toLowerCase()+"%");}
        if(!"TODAS".equals(areas)){where.append(" and a.ativo=:areaAtiva");p.addValue("areaAtiva","ATIVAS".equals(areas));}
        String condicaoSub="";
        if(!"TODAS".equals(subareas)){condicaoSub=" and s.ativo=:subareaAtiva";p.addValue("subareaAtiva","ATIVAS".equals(subareas));}
        String sql="select a.id area_id,a.descricao area,a.ativo area_ativa,s.id subarea_id,s.descricao subarea,s.ativo subarea_ativa from departamentos_contabio a "+
                "left join subareas_oficina s on s.area_id=a.id and s.empresa_id=a.empresa_id"+condicaoSub+where+" order by a.descricao,s.descricao,a.id,s.id";
        List<Linha> linhas=jdbc.query(sql,p,(r,i)->new Linha(r.getLong("area_id"),r.getString("area"),r.getBoolean("area_ativa"),
                r.getObject("subarea_id")==null?null:r.getLong("subarea_id"),r.getString("subarea"),r.getObject("subarea_ativa")==null?null:r.getBoolean("subarea_ativa")));
        long qtdAreas=linhas.stream().map(Linha::areaId).distinct().count();long qtdSubareas=linhas.stream().filter(x->x.subareaId()!=null).count();
        var empresaObj=empresas.findById(empresa).orElseThrow();String nome=empresaObj.getNomeFantasia()==null||empresaObj.getNomeFantasia().isBlank()?empresaObj.getRazaoSocial():empresaObj.getNomeFantasia();
        return new Resultado(nome,descricao==null?"":descricao.trim(),areas,subareas,qtdAreas,qtdSubareas,linhas);
    }
    private String normalizarSituacao(String valor){String s=valor==null?"TODAS":valor.toUpperCase();if(!List.of("TODAS","ATIVAS","INATIVAS").contains(s))throw new IllegalArgumentException("Selecione uma situação válida.");return s;}
    public record Resultado(String empresa,String descricao,String situacaoAreas,String situacaoSubareas,long totalAreas,long totalSubareas,List<Linha> linhas){}
    public record Linha(Long areaId,String area,Boolean areaAtiva,Long subareaId,String subarea,Boolean subareaAtiva){Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("areaId",areaId);m.put("area",area);m.put("situacaoArea",Boolean.TRUE.equals(areaAtiva)?"Ativa":"Inativa");m.put("subarea",subarea==null?"":subarea);m.put("situacaoSubarea",subareaAtiva==null?"":Boolean.TRUE.equals(subareaAtiva)?"Ativa":"Inativa");return m;}}
}
