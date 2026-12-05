package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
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
@RequestMapping("/v1/relatorios/seguradoras")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioSeguradorasController {
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioSeguradorasController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}

    @GetMapping("/opcoes") public Opcoes opcoes(){long empresa=TenantAccess.requireCurrent();List<String> estados=jdbc.query("select distinct upper(trim(estado)) estado from seguradoras where empresa_id=:empresa and nullif(trim(estado),'') is not null order by 1",Map.of("empresa",empresa),(r,i)->r.getString("estado"));return new Opcoes(nomeEmpresa(empresa),estados);}
    @GetMapping("/cidades") public List<String> cidades(@RequestParam String estado){String uf=estado.trim().toUpperCase();if(!uf.matches("[A-Z]{2}"))throw new IllegalArgumentException("Selecione um estado válido.");return jdbc.query("select distinct initcap(trim(cidade)) cidade from seguradoras where empresa_id=:empresa and upper(trim(estado))=:estado and nullif(trim(cidade),'') is not null order by 1",Map.of("empresa",TenantAccess.requireCurrent(),"estado",uf),(r,i)->r.getString("cidade"));}
    @GetMapping public Resultado consultar(@RequestParam(required=false)String nome,@RequestParam(required=false)String ativo,@RequestParam(required=false)String estado,@RequestParam(required=false)String cidade){return consultarInterno(nome,normalizarAtivo(ativo),estado,cidade);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)public ResponseEntity<byte[]>pdf(@RequestParam(required=false)String nome,@RequestParam(required=false)String ativo,@RequestParam(required=false)String estado,@RequestParam(required=false)String cidade){Resultado r=consultarInterno(nome,normalizarAtivo(ativo),estado,cidade);Map<String,Object>p=new HashMap<>();p.put("EMPRESA",r.empresa());p.put("TOTAL",r.linhas().size());boolean semDados=r.linhas().isEmpty();p.put("SEM_DADOS",semDados);List<Map<String,Object>>linhas=r.linhas().stream().map(Linha::paraMapa).toList();if(semDados)linhas=List.of(Map.of("nome","","razaoSocial","","cnpj","","situacao","","estado","","cidade",""));byte[]b=jasper.gerarRelatorioPdf("seguradoras_relatorio",p,linhas);return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=seguradoras.pdf").contentType(MediaType.APPLICATION_PDF).body(b);}

    private Resultado consultarInterno(String nome,Boolean ativo,String estado,String cidade){long empresa=TenantAccess.requireCurrent();var p=new MapSqlParameterSource().addValue("empresa",empresa);StringBuilder where=new StringBuilder(" where s.empresa_id=:empresa");if(nome!=null&&!nome.isBlank()){where.append(" and (lower(coalesce(nullif(trim(s.nome_fantasia),''),s.razao_social)) like :nome or lower(s.razao_social) like :nome)");p.addValue("nome","%"+nome.trim().toLowerCase()+"%");}if(ativo!=null){where.append(" and s.ativo=:ativo");p.addValue("ativo",ativo);}if(estado!=null&&!estado.isBlank()){String uf=estado.trim().toUpperCase();if(!uf.matches("[A-Z]{2}"))throw new IllegalArgumentException("Selecione um estado válido.");where.append(" and upper(trim(s.estado))=:estado");p.addValue("estado",uf);}if(cidade!=null&&!cidade.isBlank()){if(estado==null||estado.isBlank())throw new IllegalArgumentException("Selecione um estado antes de filtrar por cidade.");where.append(" and lower(trim(s.cidade))=lower(:cidade)");p.addValue("cidade",cidade.trim());}String sql="select s.id,coalesce(nullif(trim(s.nome_fantasia),''),s.razao_social) nome,s.razao_social,s.cnpj,s.ativo,s.estado,s.cidade from seguradoras s"+where+" order by nome,s.id limit 20000";List<Linha>linhas=jdbc.query(sql,p,(r,i)->new Linha(r.getLong("id"),r.getString("nome"),r.getString("razao_social"),r.getString("cnpj"),r.getBoolean("ativo"),r.getString("estado"),r.getString("cidade")));return new Resultado(nomeEmpresa(empresa),linhas);}
    private String nomeEmpresa(long id){var e=empresas.findById(id).orElseThrow();return e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();}
    private Boolean normalizarAtivo(String valor){if(valor==null||valor.isBlank())return null;return switch(valor.trim().toUpperCase(Locale.ROOT)){case "TRUE","ATIVA"->true;case "FALSE","INATIVA"->false;default->throw new IllegalArgumentException("Selecione uma situação válida.");};}
    public record Opcoes(String empresaNome,List<String>estados){}
    public record Resultado(String empresa,List<Linha>linhas){}
    public record Linha(Long id,String nome,String razaoSocial,String cnpj,Boolean ativo,String estado,String cidade){Map<String,Object>paraMapa(){Map<String,Object>m=new HashMap<>();m.put("nome",nome);m.put("razaoSocial",razaoSocial);m.put("cnpj",cnpj);m.put("situacao",Boolean.TRUE.equals(ativo)?"Ativa":"Inativa");m.put("estado",estado==null?"":estado);m.put("cidade",cidade==null?"":cidade);return m;}}
}
