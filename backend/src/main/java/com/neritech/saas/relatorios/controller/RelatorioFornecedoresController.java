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
@RequestMapping("/v1/relatorios/fornecedores")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioFornecedoresController {
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioFornecedoresController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}

    @GetMapping("/opcoes")public Opcoes opcoes(){long e=TenantContext.getCurrentTenant();List<String>estados=jdbc.query("select distinct upper(trim(estado)) estado from fornecedores where empresa_id=:e and nullif(trim(estado),'') is not null order by 1",Map.of("e",e),(r,i)->r.getString("estado"));return new Opcoes(nomeEmpresa(e),estados);}
    @GetMapping("/cidades")public List<String> cidades(@RequestParam String estado){String uf=estado.trim().toUpperCase();if(!uf.matches("[A-Z]{2}"))throw new IllegalArgumentException("Selecione um estado válido.");return jdbc.query("select distinct initcap(trim(cidade)) cidade from fornecedores where empresa_id=:e and upper(trim(estado))=:estado and nullif(trim(cidade),'') is not null order by 1",Map.of("e",TenantContext.getCurrentTenant(),"estado",uf),(r,i)->r.getString("cidade"));}
    @GetMapping public Resultado consultar(@RequestParam List<String>tiposPessoa,@RequestParam List<String>situacoes,@RequestParam(required=false)String produto,@RequestParam(required=false)String estado,@RequestParam(required=false)String cidade){return consultarInterno(tiposPessoa,situacoes,produto,estado,cidade);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)public ResponseEntity<byte[]>pdf(@RequestParam List<String>tiposPessoa,@RequestParam List<String>situacoes,@RequestParam(required=false)String produto,@RequestParam(required=false)String estado,@RequestParam(required=false)String cidade){Resultado r=consultarInterno(tiposPessoa,situacoes,produto,estado,cidade);Map<String,Object>p=new HashMap<>();p.put("EMPRESA",r.empresa());p.put("TOTAL",r.linhas().size());byte[]b=jasper.gerarRelatorioPdf("fornecedores_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=fornecedores.pdf").contentType(MediaType.APPLICATION_PDF).body(b);}

    private Resultado consultarInterno(List<String>tiposPessoa,List<String>situacoes,String produto,String estado,String cidade){long e=TenantContext.getCurrentTenant();List<String>tipos=tiposPessoa==null?List.of():tiposPessoa.stream().map(String::toUpperCase).distinct().toList();List<String>estadosSituacao=situacoes==null?List.of():situacoes.stream().map(String::toUpperCase).distinct().toList();if(tipos.isEmpty()||!List.of("FISICA","JURIDICA").containsAll(tipos))throw new IllegalArgumentException("Selecione um ou mais tipos de pessoa válidos.");if(estadosSituacao.isEmpty()||!List.of("ATIVOS","INATIVOS").containsAll(estadosSituacao))throw new IllegalArgumentException("Selecione uma ou mais situações válidas.");if(cidade!=null&&!cidade.isBlank()&&(estado==null||estado.isBlank()))throw new IllegalArgumentException("Selecione um estado antes de informar a cidade.");var p=new MapSqlParameterSource().addValue("empresa",e).addValue("tipos",tipos).addValue("situacoes",estadosSituacao.stream().map("ATIVOS"::equals).toList());StringBuilder where=new StringBuilder(" where f.empresa_id=:empresa and f.tipo_pessoa in (:tipos) and f.ativo in (:situacoes)");if(estado!=null&&!estado.isBlank()){String uf=estado.trim().toUpperCase();if(!uf.matches("[A-Z]{2}"))throw new IllegalArgumentException("Selecione um estado válido.");where.append(" and upper(trim(f.estado))=:estado");p.addValue("estado",uf);}if(cidade!=null&&!cidade.isBlank()){where.append(" and lower(trim(f.cidade))=lower(:cidade)");p.addValue("cidade",cidade.trim());}if(produto!=null&&!produto.isBlank()){where.append(" and exists(select 1 from produtos_fornecedores pf join produtos pr on pr.id=pf.produto_id and pr.empresa_id=f.empresa_id where pf.fornecedor_id=f.id and pf.ativo=true and (lower(coalesce(pr.nome,'')) like :produto or lower(coalesce(pr.descricao,'')) like :produto or lower(coalesce(pf.descricao_fornecedor,'')) like :produto))");p.addValue("produto","%"+produto.trim().toLowerCase()+"%");}String sql="select f.id,f.tipo_pessoa,coalesce(nullif(trim(f.nome_fantasia),''),f.razao_social) nome,f.razao_social,coalesce(f.cpf,f.cnpj,'') documento,f.ativo,f.estado,f.cidade,coalesce(pf.produtos,'') produtos from fornecedores f left join lateral(select string_agg(distinct pr.nome,', ' order by pr.nome) produtos from produtos_fornecedores pfx join produtos pr on pr.id=pfx.produto_id and pr.empresa_id=f.empresa_id where pfx.fornecedor_id=f.id and pfx.ativo=true) pf on true"+where+" order by nome,f.id limit 20000";List<Linha>linhas=jdbc.query(sql,p,(r,i)->new Linha(r.getLong("id"),r.getString("tipo_pessoa"),r.getString("nome"),r.getString("razao_social"),r.getString("documento"),r.getBoolean("ativo"),r.getString("estado"),r.getString("cidade"),r.getString("produtos")));return new Resultado(nomeEmpresa(e),linhas);}
    private String nomeEmpresa(long id){var e=empresas.findById(id).orElseThrow();return e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();}
    public record Opcoes(String empresaNome,List<String>estados){}
    public record Resultado(String empresa,List<Linha>linhas){}
    public record Linha(Long id,String tipoPessoa,String nome,String razaoSocial,String documento,Boolean ativo,String estado,String cidade,String produtos){Map<String,Object>paraMapa(){Map<String,Object>m=new HashMap<>();m.put("tipoPessoa",tipoPessoa);m.put("nome",nome);m.put("razaoSocial",razaoSocial);m.put("documento",documento);m.put("situacao",Boolean.TRUE.equals(ativo)?"Ativo":"Inativo");m.put("estado",estado==null?"":estado);m.put("cidade",cidade==null?"":cidade);m.put("produtos",produtos);return m;}}
}
