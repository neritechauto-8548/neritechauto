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
@RequestMapping("/v1/relatorios/fabricantes-pecas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioFabricantesController {
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioFabricantesController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}
    @GetMapping public Resultado consultar(@RequestParam(defaultValue="")String descricao,@RequestParam(defaultValue="true")boolean ativos,@RequestParam(defaultValue="false")boolean inativos,@RequestParam(defaultValue="")String de,@RequestParam(defaultValue="")String ate){return gerar(descricao,ativos,inativos,de,ate);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)public ResponseEntity<byte[]>pdf(@RequestParam(defaultValue="")String descricao,@RequestParam(defaultValue="true")boolean ativos,@RequestParam(defaultValue="false")boolean inativos,@RequestParam(defaultValue="")String de,@RequestParam(defaultValue="")String ate){Resultado r=gerar(descricao,ativos,inativos,de,ate);Map<String,Object>p=new HashMap<>();p.put("TOTAL",r.linhas().size());byte[]b=jasper.gerarRelatorioPdf("fabricantes_pecas_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=fabricantes.pdf").contentType(MediaType.APPLICATION_PDF).body(b);}
    private Resultado gerar(String descricaoInformada,boolean ativos,boolean inativos,String deInformado,String ateInformado){if(!ativos&&!inativos)throw new IllegalArgumentException("Selecione fabricantes ativos, inativos ou ambos.");long empresa=TenantContext.getCurrentTenant();String descricao=descricaoInformada==null?"":descricaoInformada.trim(),de=deInformado==null?"":deInformado.trim(),ate=ateInformado==null?"":ateInformado.trim();var p=new MapSqlParameterSource().addValue("empresa",empresa).addValue("descricao",descricao).addValue("ativos",ativos).addValue("inativos",inativos);String where="";if(!de.isBlank()&&ate.isBlank()){p.addValue("prefixo",de);where="and lower(f.descricao) like lower(:prefixo)||'%'";}else if(!de.isBlank()){p.addValue("de",de).addValue("ate",ate);where="and lower(f.descricao)>=lower(:de) and lower(f.descricao)<=lower(:ate)";}else if(!ate.isBlank()){p.addValue("ate",ate);where="and lower(f.descricao)<=lower(:ate)";}String sql="""
        select f.id,f.descricao,f.ativo,f.bloqueado,f.data_cadastro as data_cadastro
          from fabricantes_pecas f
         where f.empresa_id=:empresa and (:descricao='' or f.descricao ilike '%'||:descricao||'%')
           and ((:ativos and f.ativo=true) or (:inativos and f.ativo=false)) %s
         order by lower(f.descricao),f.id
        """.formatted(where);List<Linha>linhas=jdbc.query(sql,p,(r,n)->new Linha(r.getLong("id"),r.getString("descricao"),r.getBoolean("ativo"),r.getBoolean("bloqueado"),r.getTimestamp("data_cadastro")==null?"":r.getTimestamp("data_cadastro").toLocalDateTime().toLocalDate().toString()));return new Resultado(linhas);}
    public record Resultado(List<Linha>linhas){}public record Linha(Long id,String descricao,boolean ativo,boolean bloqueado,String dataCadastro){Map<String,Object>paraMapa(){return Map.of("id",id,"descricao",descricao,"ativo",ativo,"bloqueado",bloqueado,"dataCadastro",dataCadastro);}}
}
