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

/** Comparativo tenant-scoped entre ordens de serviço, faturas e títulos a receber. */
@RestController
@RequestMapping("/v1/relatorios/os-financeiro")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioOsFinanceiroController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> REFERENCIAS = List.of("ENTREGA", "AUTORIZACAO", "FECHAMENTO");
    private static final List<String> MODELOS = List.of("SEM_FINANCEIRO_DIVERGENTE", "VISAO_GERAL");
    private static final List<String> VALORES = List.of("BRUTO", "LIQUIDO");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioOsFinanceiroController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow();
        String nome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank() ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa and coalesce(status,'ATIVO') not in ('INATIVO','DESLIGADO') order by nome_completo",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var documentos = jdbc.query("select id,descricao nome from fin_tipos_documento where empresa_id=:empresa and ativo=true order by descricao",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(empresaId, nome, funcionarios, documentos);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="SEM_FINANCEIRO_DIVERGENTE") String modelo,
            @RequestParam(defaultValue="ENTREGA") String dataReferencia,
            @RequestParam(defaultValue="BRUTO") String valorComparado,
            @RequestParam(defaultValue="false") boolean somenteSemFinanceiro,
            @RequestParam(required=false) List<Long> funcionarioIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds) {
        return consultarInterno(dataInicio,dataFim,modelo,dataReferencia,valorComparado,somenteSemFinanceiro,funcionarioIds,tipoDocumentoIds);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="SEM_FINANCEIRO_DIVERGENTE") String modelo,
            @RequestParam(defaultValue="ENTREGA") String dataReferencia,
            @RequestParam(defaultValue="BRUTO") String valorComparado,
            @RequestParam(defaultValue="false") boolean somenteSemFinanceiro,
            @RequestParam(required=false) List<Long> funcionarioIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds) {
        Resultado resultado=consultarInterno(dataInicio,dataFim,modelo,dataReferencia,valorComparado,somenteSemFinanceiro,funcionarioIds,tipoDocumentoIds);
        Map<String,Object> parametros=new HashMap<>();
        parametros.put("NOME_EMPRESA", resultado.empresa()); parametros.put("TITULO", resultado.titulo()); parametros.put("PERIODO", resultado.periodo());
        parametros.put("DATA_REFERENCIA", switch(resultado.dataReferencia()){case "ENTREGA"->"Entrega";case "AUTORIZACAO"->"Autorização";default->"Fechamento";});
        parametros.put("VALOR_COMPARADO", resultado.valorComparado().equals("BRUTO")?"Valor bruto":"Valor líquido");
        parametros.put("TOTAL_OS", resultado.linhas().size());
        parametros.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        byte[] pdf=jasper.gerarRelatorioPdf("os_financeiro", parametros, resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=relatorio-os-financeiro.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim, String modelo, String referencia, String valor,
            boolean somenteSemFinanceiro, List<Long> funcionarioIds, List<Long> tipoDocumentoIds) {
        long empresaId=TenantContext.getCurrentTenant();
        if (inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1))) throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        modelo=modelo==null?"":modelo.toUpperCase(); referencia=referencia==null?"":referencia.toUpperCase(); valor=valor==null?"":valor.toUpperCase();
        if(!MODELOS.contains(modelo)||!REFERENCIAS.contains(referencia)||!VALORES.contains(valor)) throw new IllegalArgumentException("Modelo, referência ou valor de comparação inválido.");
        String coluna=switch(referencia){case "ENTREGA"->"os.data_entrega";case "AUTORIZACAO"->"os.data_aprovacao_cliente";default->"os.data_fim_execucao";};
        String valorFinanceiro=valor.equals("BRUTO")?"coalesce(fin.valor_bruto,0)":"coalesce(fin.valor_liquido,0)";
        StringBuilder where=new StringBuilder(" where os.empresa_id=:empresa and ").append(coluna).append("::date between :inicio and :fim");
        var args=new MapSqlParameterSource().addValue("empresa",empresaId).addValue("inicio",inicio).addValue("fim",fim);
        if(funcionarioIds!=null&&!funcionarioIds.isEmpty()){where.append(" and orc.responsavel_orcamento_id in (:funcionarios)");args.addValue("funcionarios",funcionarioIds);}
        if(tipoDocumentoIds!=null&&!tipoDocumentoIds.isEmpty()){where.append(" and exists(select 1 from fin_contas_receber cr join fin_faturas ff on ff.id=cr.fatura_id and ff.empresa_id=cr.empresa_id where ff.ordem_servico_id=os.id and cr.empresa_id=os.empresa_id and cr.tipo_documento_id in (:documentos))");args.addValue("documentos",tipoDocumentoIds);}
        if(modelo.equals("SEM_FINANCEIRO_DIVERGENTE")) where.append(" and (fin.quantidade=0 or abs(coalesce(os.valor_total,0)-").append(valorFinanceiro).append(")>0.01)");
        if(somenteSemFinanceiro) where.append(" and fin.quantidade=0");
        String sql="select os.id,os.numero_os,coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'Cliente') cliente,coalesce(v.placa,'') placa,"+
                "coalesce(f.nome_completo,'') funcionario,"+coluna+"::date data_referencia,coalesce(st.nome,'') situacao,coalesce(fin.quantidade,0) quantidade_financeiros,"+
                "coalesce(os.valor_total,0) valor_ordem,coalesce(fin.valor_bruto,0) valor_bruto,coalesce(fin.valor_liquido,0) valor_liquido,"+
                "coalesce(fin.documentos,'') documentos,case when coalesce(fin.quantidade,0)=0 then 'SEM FINANCEIRO' when abs(coalesce(os.valor_total,0)-"+valorFinanceiro+")>0.01 then 'VALOR DIVERGENTE' else 'CONCILIADO' end situacao_financeira "+
                "from ordens_servico os left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id "+
                "left join lateral(select o.responsavel_orcamento_id from orcamentos o where o.ordem_servico_id=os.id order by o.versao desc,o.id desc limit 1) orc on true left join funcionarios f on f.id=orc.responsavel_orcamento_id and f.empresa_id=os.empresa_id "+
                "left join lateral(select count(*) quantidade,sum(coalesce(ff.valor_servicos,0)+coalesce(ff.valor_produtos,0)) valor_bruto,sum(ff.valor_total) valor_liquido,string_agg(distinct docs.documentos,', ' order by docs.documentos) documentos "+
                "from fin_faturas ff left join lateral(select string_agg(distinct td.descricao,', ' order by td.descricao) documentos from fin_contas_receber cr join fin_tipos_documento td on td.id=cr.tipo_documento_id and td.empresa_id=cr.empresa_id where cr.fatura_id=ff.id and cr.empresa_id=ff.empresa_id) docs on true where ff.ordem_servico_id=os.id and ff.empresa_id=os.empresa_id) fin on true"+where+" order by "+coluna+",os.numero_os limit 5000";
        List<Linha> linhas=jdbc.query(sql,args,(r,n)->new Linha(r.getLong("id"),r.getString("numero_os"),r.getString("cliente"),r.getString("placa"),r.getString("funcionario"),r.getDate("data_referencia")==null?"—":r.getDate("data_referencia").toLocalDate().format(DATA),r.getString("situacao"),r.getInt("quantidade_financeiros"),r.getBigDecimal("valor_ordem"),r.getBigDecimal("valor_bruto"),r.getBigDecimal("valor_liquido"),r.getString("documentos"),r.getString("situacao_financeira")));
        var empresa=empresas.findById(empresaId).orElseThrow(); String nome=empresa.getNomeFantasia()==null||empresa.getNomeFantasia().isBlank()?empresa.getRazaoSocial():empresa.getNomeFantasia();
        return new Resultado(modelo.equals("VISAO_GERAL")?"O.S. x Financeiro — Visão geral":"O.S. sem financeiro ou com valor divergente",nome,inicio.format(DATA)+" a "+fim.format(DATA),referencia,valor,linhas);
    }

    public record Opcao(Long id,String nome){}
    public record Opcoes(Long empresaId,String empresaNome,List<Opcao> funcionarios,List<Opcao> tiposDocumento){}
    public record Resultado(String titulo,String empresa,String periodo,String dataReferencia,String valorComparado,List<Linha> linhas){}
    public record Linha(Long id,String numeroOS,String cliente,String placa,String funcionario,String dataReferencia,String situacao,int quantidadeFinanceiros,BigDecimal valorOrdem,BigDecimal valorBruto,BigDecimal valorLiquido,String documentos,String situacaoFinanceira){
        Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("numeroOS",numeroOS);m.put("cliente",cliente);m.put("placa",placa);m.put("funcionario",funcionario);m.put("dataReferencia",dataReferencia);m.put("situacao",situacao);m.put("quantidadeFinanceiros",quantidadeFinanceiros);m.put("valorOrdem",valorOrdem);m.put("valorBruto",valorBruto);m.put("valorLiquido",valorLiquido);m.put("documentos",documentos);m.put("situacaoFinanceira",situacaoFinanceira);return m;}
    }
}
