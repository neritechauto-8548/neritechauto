package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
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

/** Comparativo tenant-scoped entre ordens de serviço e documentos fiscais eletrônicos. */
@RestController
@RequestMapping("/v1/relatorios/os-nota")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioOsNotaController {
    private static final DateTimeFormatter DATA=DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> REFERENCIAS=List.of("ENTRADA","AUTORIZACAO","FECHAMENTO");
    private static final List<String> SITUACOES_OS=List.of("ABERTAS","AUTORIZADAS","FECHADAS","CANCELADAS");
    private static final List<String> SITUACOES_NF=List.of("EM_DIGITACAO","AUTORIZADA","EM_PROCESSAMENTO","CANCELADA","NEGADA","REJEITADA","ERRO");
    private static final List<String> TIPOS_NF=List.of("NFE","NFCE","NFSE");
    private final NamedParameterJdbcTemplate jdbc; private final EmpresaRepository empresas; private final JasperRelatorioService jasper;
    public RelatorioOsNotaController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}

    @GetMapping("/opcoes") public Opcoes opcoes(){long id=TenantContext.getCurrentTenant();var e=empresas.findById(id).orElseThrow();return new Opcoes(id,e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia());}

    @GetMapping public Resultado consultar(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="AUTORIZACAO") String dataReferencia,@RequestParam List<String> situacoesOS,
            @RequestParam(required=false) List<String> situacoesNota,@RequestParam(required=false) List<String> tiposNota,
            @RequestParam(defaultValue="false") boolean somenteSemNota,@RequestParam(defaultValue="false") boolean comFinanceiro){
        return consultarInterno(dataInicio,dataFim,dataReferencia,situacoesOS,situacoesNota,tiposNota,somenteSemNota,comFinanceiro);
    }

    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE) public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="AUTORIZACAO") String dataReferencia,@RequestParam List<String> situacoesOS,
            @RequestParam(required=false) List<String> situacoesNota,@RequestParam(required=false) List<String> tiposNota,
            @RequestParam(defaultValue="false") boolean somenteSemNota,@RequestParam(defaultValue="false") boolean comFinanceiro){
        Resultado resultado=consultarInterno(dataInicio,dataFim,dataReferencia,situacoesOS,situacoesNota,tiposNota,somenteSemNota,comFinanceiro);
        Map<String,Object> p=new HashMap<>();p.put("NOME_EMPRESA",resultado.empresa());p.put("TITULO",resultado.titulo());p.put("PERIODO",resultado.periodo());p.put("TOTAL",resultado.linhas().size());p.put("REPORT_LOCALE",Locale.forLanguageTag("pt-BR"));
        byte[] pdf=jasper.gerarRelatorioPdf("os_nota_fiscal",p,resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=relatorio-os-nota-fiscal.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,String referencia,List<String> osSelecionadas,List<String> nfSelecionadas,List<String> tiposSelecionados,boolean somenteSemNota,boolean comFinanceiro){
        if(inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1)))throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        referencia=referencia==null?"":referencia.toUpperCase(Locale.ROOT);if(!REFERENCIAS.contains(referencia))throw new IllegalArgumentException("Data de referência inválida.");
        List<String> os=limpar(osSelecionadas,SITUACOES_OS),nf=limpar(nfSelecionadas,SITUACOES_NF),tipos=limpar(tiposSelecionados,TIPOS_NF);
        if(os.isEmpty())throw new IllegalArgumentException("Selecione ao menos uma situação da O.S.");
        if(tipos.contains("NFSE"))throw new IllegalArgumentException("NFS-e não pode ser consultada: o domínio ainda não possui uma fonte fiscal persistida para este tipo.");
        long empresa=TenantContext.getCurrentTenant();String data=switch(referencia){case "ENTRADA"->"coalesce(os.data_abertura,os.data_cadastro)::date";case "AUTORIZACAO"->"os.data_aprovacao_cliente::date";default->"os.data_fim_execucao::date";};
        var a=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim).addValue("situacoesOS",os);
        StringBuilder where=new StringBuilder(" where os.empresa_id=:empresa and ").append(data).append(" between :inicio and :fim and (case when coalesce(st.cancela_os,false) then 'CANCELADAS' when coalesce(st.finaliza_os,false) then 'FECHADAS' when coalesce(os.aprovado_cliente,false) then 'AUTORIZADAS' else 'ABERTAS' end) in (:situacoesOS)");
        if(somenteSemNota)where.append(" and coalesce(nf.quantidade,0)=0 and (case when coalesce(st.cancela_os,false) then 'CANCELADAS' when coalesce(st.finaliza_os,false) then 'FECHADAS' when coalesce(os.aprovado_cliente,false) then 'AUTORIZADAS' else 'ABERTAS' end) in ('AUTORIZADAS','FECHADAS')");
        if(comFinanceiro)where.append(" and exists(select 1 from fin_contas_receber cr join fin_faturas ff on ff.id=cr.fatura_id and ff.empresa_id=cr.empresa_id where ff.ordem_servico_id=os.id and ff.empresa_id=os.empresa_id)");
        if(!nf.isEmpty()){where.append(" and exists(select 1 from fin_nfe nx join fin_faturas fx on fx.id=nx.fatura_id and fx.empresa_id=nx.empresa_id where fx.ordem_servico_id=os.id and nx.empresa_id=os.empresa_id and (case when coalesce(nx.cancelada,false) or nx.status_sefaz='CANCELADA' then 'CANCELADA' when nx.status_sefaz='DENEGADA' then 'NEGADA' when nx.status_sefaz is null then 'EM_DIGITACAO' else nx.status_sefaz end) in (:situacoesNF))");a.addValue("situacoesNF",nf);}
        if(!tipos.isEmpty()){where.append(" and exists(select 1 from fin_nfe nx join fin_faturas fx on fx.id=nx.fatura_id and fx.empresa_id=nx.empresa_id where fx.ordem_servico_id=os.id and nx.empresa_id=os.empresa_id and ((nx.modelo_nf='55' and 'NFE' in (:tiposNF)) or (nx.modelo_nf='65' and 'NFCE' in (:tiposNF))))");a.addValue("tiposNF",tipos);}
        String sql="select os.id,os.numero_os,coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'Cliente') cliente,"+data+" data_referencia,coalesce(st.nome,'') situacao_os,coalesce(nf.quantidade,0) quantidade,coalesce(nf.notas,'') notas,coalesce(nf.situacoes,'') situacoes_nota,coalesce(nf.tipos,'') tipos_nota,coalesce(nf.total,0) valor_notas,coalesce(fin.quantidade,0)>0 tem_financeiro from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id "+
                "left join lateral(select count(*) quantidade,string_agg(concat_ws(' / ',n.numero_nfe::text,n.serie_nfe::text),', ' order by n.numero_nfe) notas,string_agg(distinct case when coalesce(n.cancelada,false) or n.status_sefaz='CANCELADA' then 'CANCELADA' when n.status_sefaz='DENEGADA' then 'NEGADA' when n.status_sefaz is null then 'EM_DIGITACAO' else n.status_sefaz end,', ' order by case when coalesce(n.cancelada,false) or n.status_sefaz='CANCELADA' then 'CANCELADA' when n.status_sefaz='DENEGADA' then 'NEGADA' when n.status_sefaz is null then 'EM_DIGITACAO' else n.status_sefaz end) situacoes,string_agg(distinct case n.modelo_nf when '55' then 'NF-e' when '65' then 'NFC-e' else 'Modelo '||n.modelo_nf end,', ' order by case n.modelo_nf when '55' then 'NF-e' when '65' then 'NFC-e' else 'Modelo '||n.modelo_nf end) tipos,sum(n.valor_total_nf) total from fin_nfe n join fin_faturas f on f.id=n.fatura_id and f.empresa_id=n.empresa_id where f.ordem_servico_id=os.id and n.empresa_id=os.empresa_id) nf on true "+
                "left join lateral(select count(*) quantidade from fin_faturas f join fin_contas_receber cr on cr.fatura_id=f.id and cr.empresa_id=f.empresa_id where f.ordem_servico_id=os.id and f.empresa_id=os.empresa_id) fin on true"+where+" order by "+data+",os.numero_os limit 5000";
        List<Linha> linhas=jdbc.query(sql,a,(r,n)->new Linha(r.getLong("id"),r.getString("numero_os"),r.getString("cliente"),r.getDate("data_referencia")==null?"—":r.getDate("data_referencia").toLocalDate().format(DATA),r.getString("situacao_os"),r.getInt("quantidade"),r.getString("notas"),r.getString("situacoes_nota"),r.getString("tipos_nota"),r.getBigDecimal("valor_notas"),r.getBoolean("tem_financeiro")));
        var e=empresas.findById(empresa).orElseThrow();String nome=e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();
        return new Resultado(nome,"O.S. x Nota fiscal",inicio.format(DATA)+" a "+fim.format(DATA),linhas);
    }
    private List<String> limpar(List<String> informadas,List<String> permitidas){if(informadas==null)return List.of();List<String> normalizadas=informadas.stream().map(s->s.toUpperCase(Locale.ROOT)).distinct().toList();if(!permitidas.containsAll(normalizadas))throw new IllegalArgumentException("Há uma situação ou tipo de nota fiscal inválido.");return normalizadas;}
    public record Opcoes(long empresaId,String empresaNome){}
    public record Resultado(String empresa,String titulo,String periodo,List<Linha> linhas){}
    public record Linha(Long id,String numeroOS,String cliente,String dataReferencia,String situacaoOS,int quantidade,String notas,String situacoesNota,String tiposNota,BigDecimal valorNotas,boolean temFinanceiro){Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("numeroOS",numeroOS);m.put("cliente",cliente);m.put("dataReferencia",dataReferencia);m.put("situacaoOS",situacaoOS);m.put("quantidade",quantidade);m.put("notas",notas);m.put("situacoesNota",situacoesNota);m.put("tiposNota",tiposNota);m.put("valorNotas",valorNotas);m.put("temFinanceiro",temFinanceiro?"Sim":"Não");return m;}}
}
