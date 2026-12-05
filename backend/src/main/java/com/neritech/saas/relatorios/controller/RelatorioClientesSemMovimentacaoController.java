package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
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

/** Clientes sem O.S. no intervalo, com status e tipos persistidos no domínio. */
@RestController @RequestMapping("/v1/relatorios/clientes-sem-movimentacao") @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioClientesSemMovimentacaoController {
    private static final DateTimeFormatter DATA=DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> SITUACOES=List.of("ABERTOS","AUTORIZADOS","FECHADOS");
    private static final List<String> TIPOS=List.of("MANUTENCAO","REPARO","REVISAO","DIAGNOSTICO","ORCAMENTO","GARANTIA","RECALL","VENDA_PRODUTO","CORTESIA","PERDA_TOTAL");
    private final NamedParameterJdbcTemplate jdbc;private final EmpresaRepository empresas;private final JasperRelatorioService jasper;
    public RelatorioClientesSemMovimentacaoController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}
    @GetMapping("/opcoes") public Opcoes opcoes(){long empresa=TenantContext.getCurrentTenant();var registro=empresas.findById(empresa).orElseThrow();String nome=registro.getNomeFantasia()==null||registro.getNomeFantasia().isBlank()?registro.getRazaoSocial():registro.getNomeFantasia();return new Opcoes(empresa,nome);}
    @GetMapping public Resultado consultar(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam List<String> situacoes,@RequestParam(defaultValue="false") boolean incluirInativos,@RequestParam(required=false) List<String> tipos){return consultarInterno(dataInicio,dataFim,situacoes,incluirInativos,tipos);}
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE) public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam List<String> situacoes,@RequestParam(defaultValue="false") boolean incluirInativos,@RequestParam(required=false) List<String> tipos){var r=consultarInterno(dataInicio,dataFim,situacoes,incluirInativos,tipos);Map<String,Object> p=new HashMap<>();p.put("NOME_EMPRESA",r.empresa());p.put("TITULO","Clientes sem movimentação");p.put("PERIODO",r.periodo());p.put("TOTAL",r.linhas().size());byte[] bytes=jasper.gerarRelatorioPdf("clientes_sem_movimentacao",p,r.linhas().stream().map(Linha::paraMapa).toList());return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=clientes-sem-movimentacao.pdf").contentType(MediaType.APPLICATION_PDF).body(bytes);}
    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,List<String> situacoes,boolean incluirInativos,List<String> tipos){long empresa=TenantContext.getCurrentTenant();if(inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1)))throw new IllegalArgumentException("Informe um período válido de até 12 meses.");var estados=situacoes==null?List.<String>of():situacoes.stream().map(x->x.toUpperCase()).distinct().toList();var tiposOs=tipos==null||tipos.isEmpty()?TIPOS:tipos.stream().map(x->x.toUpperCase()).distinct().toList();if(estados.isEmpty()||!SITUACOES.containsAll(estados))throw new IllegalArgumentException("Selecione ao menos uma situação válida.");if(!TIPOS.containsAll(tiposOs))throw new IllegalArgumentException("Tipo de ordem de serviço inválido.");StringBuilder status=new StringBuilder("(");for(int i=0;i<estados.size();i++){if(i>0)status.append(" or ");switch(estados.get(i)){case "ABERTOS"->status.append("(coalesce(os.aprovado_cliente,false)=false and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)");case "AUTORIZADOS"->status.append("(coalesce(os.aprovado_cliente,false)=true and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)");case "FECHADOS"->status.append("coalesce(st.finaliza_os,false)=true");}}status.append(")");var a=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim).addValue("tipos",tiposOs);String ativos=incluirInativos?"":" and coalesce(c.status,'ATIVO') not in ('INATIVO')";String sql="select c.id,coalesce(nullif(c.nome_fantasia,''),nullif(c.razao_social,''),c.nome_completo) nome,coalesce(c.cpf,c.cnpj,'') documento,c.tipo_cliente,c.status,coalesce(endereco.estado,'') estado,coalesce(endereco.cidade,'') cidade from cliente c left join lateral(select e.estado,e.cidade from enderecos_clientes e where e.cliente_id=c.id and e.empresa_id=c.empresa_id order by e.principal desc,e.id limit 1) endereco on true where c.empresa_id=:empresa"+ativos+" and not exists(select 1 from ordens_servico os left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id where os.empresa_id=c.empresa_id and os.cliente_id=c.id and os.data_cadastro::date between :inicio and :fim and os.tipo_os in (:tipos) and "+status+") order by nome limit 10000";List<Linha> linhas=jdbc.query(sql,a,(r,n)->new Linha(r.getLong("id"),r.getString("nome"),r.getString("documento"),r.getString("tipo_cliente"),r.getString("status"),r.getString("estado"),r.getString("cidade")));var e=empresas.findById(empresa).orElseThrow();String nome=e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();return new Resultado(nome,inicio.format(DATA)+" a "+fim.format(DATA),linhas);}
    public record Opcoes(long empresaId,String empresaNome){} public record Resultado(String empresa,String periodo,List<Linha> linhas){} public record Linha(Long id,String nome,String documento,String tipoPessoa,String situacao,String estado,String cidade){Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("nome",nome);m.put("documento",documento);m.put("tipoPessoa",tipoPessoa);m.put("situacao",situacao);m.put("estado",estado);m.put("cidade",cidade);return m;}}
}
