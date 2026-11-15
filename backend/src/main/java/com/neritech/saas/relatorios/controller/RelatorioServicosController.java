package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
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
@RequestMapping("/v1/relatorios/servicos")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioServicosController {
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioServicosController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc=jdbc; this.empresas=empresas; this.jasper=jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa=TenantContext.getCurrentTenant();
        String nome=empresas.findById(empresa).map(e->e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia()).orElseThrow();
        List<OpcaoArea> areas=jdbc.query("select id,descricao from departamentos_contabio where empresa_id=:empresa order by descricao,id",Map.of("empresa",empresa),(r,i)->new OpcaoArea(r.getLong("id"),r.getString("descricao")));
        return new Opcoes(empresa,nome,areas);
    }

    @GetMapping public Resultado consultar(@RequestParam(required=false) String descricao,@RequestParam(required=false) Long areaId,
            @RequestParam(required=false) List<Long> empresaIds,@RequestParam(required=false) BigDecimal tempoDe,@RequestParam(required=false) BigDecimal tempoAte) {
        return consultarInterno(descricao,areaId,empresaIds,tempoDe,tempoAte);
    }

    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam(required=false) String descricao,@RequestParam(required=false) Long areaId,
            @RequestParam(required=false) List<Long> empresaIds,@RequestParam(required=false) BigDecimal tempoDe,@RequestParam(required=false) BigDecimal tempoAte) {
        Resultado r=consultarInterno(descricao,areaId,empresaIds,tempoDe,tempoAte);Map<String,Object> p=new HashMap<>();p.put("EMPRESA",r.empresa());p.put("TOTAL",r.linhas().size());
        byte[] arquivo=jasper.gerarRelatorioPdf("servicos_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=servicos.pdf").contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado consultarInterno(String descricao,Long areaId,List<Long> empresaIds,BigDecimal tempoDe,BigDecimal tempoAte) {
        long empresa=TenantContext.getCurrentTenant();
        if(empresaIds!=null&&!empresaIds.isEmpty()&&(empresaIds.size()!=1||empresaIds.getFirst()!=empresa)) throw new IllegalArgumentException("A consulta está limitada à empresa autenticada; seleção multiempresa depende de uma permissão explícita.");
        if(tempoDe!=null&&tempoDe.signum()<0||tempoAte!=null&&tempoAte.signum()<0) throw new IllegalArgumentException("A faixa de tempo não pode conter valores negativos.");
        if(tempoDe!=null&&tempoAte!=null&&tempoDe.compareTo(tempoAte)>0) throw new IllegalArgumentException("O tempo inicial não pode ser maior que o tempo final.");
        var p=new MapSqlParameterSource().addValue("empresa",empresa);StringBuilder where=new StringBuilder(" where s.empresa_id=:empresa");
        if(descricao!=null&&!descricao.isBlank()){where.append(" and (lower(s.nome) like :descricao or lower(coalesce(s.codigo,'')) like :descricao)");p.addValue("descricao","%"+descricao.trim().toLowerCase()+"%");}
        if(areaId!=null){where.append(" and s.area_id=:area");p.addValue("area",areaId);}
        if(tempoDe!=null){where.append(" and s.tempo_previsto_horas>=:tempoDe");p.addValue("tempoDe",tempoDe);}
        if(tempoAte!=null){where.append(" and s.tempo_previsto_horas<=:tempoAte");p.addValue("tempoAte",tempoAte);}
        String sql="select s.id,s.codigo,s.nome,s.unidade,s.tempo_previsto_horas,s.preco_base,s.custo,s.ativo,a.descricao area from servicos s left join departamentos_contabio a on a.id=s.area_id and a.empresa_id=s.empresa_id"+where+" order by s.nome,s.id limit 20000";
        List<Linha> linhas=jdbc.query(sql,p,(r,i)->new Linha(r.getLong("id"),r.getString("codigo"),r.getString("nome"),r.getString("area"),r.getString("unidade"),r.getBigDecimal("tempo_previsto_horas"),r.getBigDecimal("preco_base"),r.getBigDecimal("custo"),r.getBoolean("ativo")));
        String nome=empresas.findById(empresa).map(e->e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia()).orElseThrow();return new Resultado(nome,linhas);
    }
    public record Opcoes(Long empresaId,String empresaNome,List<OpcaoArea> areas){}
    public record OpcaoArea(Long id,String descricao){}
    public record Resultado(String empresa,List<Linha> linhas){}
    public record Linha(Long id,String codigo,String nome,String area,String unidade,BigDecimal tempoPrevisto,BigDecimal precoBase,BigDecimal custo,Boolean ativo){Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("codigo",codigo==null?"":codigo);m.put("nome",nome);m.put("area",area==null?"":area);m.put("unidade",unidade);m.put("tempoPrevisto",tempoPrevisto);m.put("precoBase",precoBase);m.put("custo",custo);m.put("situacao",Boolean.TRUE.equals(ativo)?"Ativo":"Inativo");return m;}}
}
