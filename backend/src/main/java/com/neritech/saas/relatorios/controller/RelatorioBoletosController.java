package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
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

@RestController
@RequestMapping("/v1/relatorios/boletos")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorio_boletos') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioBoletosController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> SITUACOES_BOLETO = List.of("EMITIDO", "REMESSA_GERADA", "RETORNO_LIQUIDADO", "BAIXADO", "REJEITADO", "RETORNO_PROCESSADO", "BAIXA_SOLICITADA");
    private static final List<String> SITUACOES_NF = List.of("AUTORIZADA", "CANCELADA", "NEGADA", "EM_DIGITACAO", "EM_PROCESSAMENTO", "EM_CANCELAMENTO", "SUBSTITUIDA");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioBoletosController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) { this.jdbc=jdbc; this.empresas=empresas; this.jasper=jasper; }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa=TenantContext.getCurrentTenant(); var e=empresas.findById(empresa).orElseThrow();
        String nome=e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();
        var clientes=jdbc.query("select id,coalesce(nullif(nome_fantasia,''),nullif(nome_completo,''),razao_social,'Cliente') nome from cliente where empresa_id=:empresa order by nome,id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var seguradoras=jdbc.query("select id,coalesce(nullif(nome_fantasia,''),razao_social,'Seguradora') nome from seguradoras where empresa_id=:empresa and ativo=true order by nome,id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        return new Opcoes(empresa,nome==null?"Empresa da sessão":nome,clientes,seguradoras,SITUACOES_BOLETO,SITUACOES_NF);
    }

    @GetMapping public Resultado consultar(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam(defaultValue="EMISSAO")String referencia,@RequestParam(required=false)List<String> situacoesBoleto,@RequestParam(required=false)List<String> situacoesNota,@RequestParam(required=false)List<Long> clienteIds,@RequestParam(required=false)List<Long> seguradoraIds) { return gerar(dataInicio,dataFim,referencia,situacoesBoleto,situacoesNota,clienteIds,seguradoraIds); }
    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam(defaultValue="EMISSAO")String referencia,@RequestParam(required=false)List<String> situacoesBoleto,@RequestParam(required=false)List<String> situacoesNota,@RequestParam(required=false)List<Long> clienteIds,@RequestParam(required=false)List<Long> seguradoraIds) {
        Resultado r=gerar(dataInicio,dataFim,referencia,situacoesBoleto,situacoesNota,clienteIds,seguradoraIds); Map<String,Object> p=new HashMap<>();
        p.put("NOME_EMPRESA",r.empresa()); p.put("PERIODO",r.inicio().format(DATA)+" a "+r.fim().format(DATA)); p.put("REFERENCIA",r.referencia().equals("VENCIMENTO")?"Vencimento":"Emissão"); p.put("TOTAL",r.total()); p.put("TOTAL_LINHAS",r.linhas().size());
        byte[] b=jasper.gerarRelatorioPdf("boletos_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=relatorio-boletos-bancarios.pdf").contentType(MediaType.APPLICATION_PDF).body(b);
    }

    private Resultado gerar(LocalDate inicio,LocalDate fim,String ref,List<String> boletos,List<String> notas,List<Long> clientes,List<Long> seguradoras) {
        long empresa=TenantContext.getCurrentTenant(); if(inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1)))throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        String referencia=ref==null?"":ref.toUpperCase(); if(!List.of("EMISSAO","VENCIMENTO").contains(referencia))throw new IllegalArgumentException("Referência deve ser EMISSAO ou VENCIMENTO.");
        List<String> sb=(boletos==null||boletos.isEmpty())?SITUACOES_BOLETO:boletos.stream().distinct().toList(); List<String> sn=(notas==null||notas.isEmpty())?SITUACOES_NF:notas.stream().distinct().toList();
        if(!SITUACOES_BOLETO.containsAll(sb)||!SITUACOES_NF.containsAll(sn))throw new IllegalArgumentException("Uma ou mais situações selecionadas não são suportadas pelo domínio.");
        boolean temCliente=clientes!=null&&!clientes.isEmpty(),temSeguradora=seguradoras!=null&&!seguradoras.isEmpty(); MapSqlParameterSource a=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim).addValue("boletos",sb).addValue("notas",sn);
        if(temCliente)a.addValue("clientes",clientes); if(temSeguradora)a.addValue("seguradoras",seguradoras);
        String data=referencia.equals("VENCIMENTO")?"b.data_vencimento":"b.data_emissao";
        String filtroParte=(temCliente&&temSeguradora)?" and (cr.cliente_id in (:clientes) or cr.seguradora_id in (:seguradoras))":temCliente?" and cr.cliente_id in (:clientes)":temSeguradora?" and cr.seguradora_id in (:seguradoras)":"";
        String sql="select b.id,b.nosso_numero,coalesce(b.numero_documento,cr.numero_documento,cr.numero_titulo,'') documento,b.codigo_parcela,"+
                "b.data_emissao,b.data_vencimento,b.valor,b.situacao situacao_boleto,coalesce(b.ultima_ocorrencia,'') ocorrencia,cb.banco_nome banco,"+
                "coalesce(nullif(c.nome_fantasia,''),nullif(c.nome_completo,''),c.razao_social,nullif(s.nome_fantasia,''),s.razao_social,cr.descricao,'Devedor') devedor,"+
                "coalesce(nf.numeros,'') notas,coalesce(nf.situacoes,'Sem nota fiscal') situacoes_nota " +
                "from fin_boletos_bancarios b join fin_contas_receber cr on cr.id=b.conta_receber_id and cr.empresa_id=b.empresa_id " +
                "join contas_bancarias cb on cb.id=b.conta_bancaria_id and cb.empresa_id=b.empresa_id " +
                "left join cliente c on c.id=cr.cliente_id and c.empresa_id=cr.empresa_id left join seguradoras s on s.id=cr.seguradora_id and s.empresa_id=cr.empresa_id " +
                "left join lateral (select string_agg(distinct concat(n.numero_nfe,'/',n.serie_nfe),', ' order by concat(n.numero_nfe,'/',n.serie_nfe)) numeros,"+
                "string_agg(distinct case when n.cancelada=true or n.status_sefaz='CANCELADA' then 'CANCELADA' when n.status_sefaz='DENEGADA' then 'NEGADA' when n.status_sefaz is null then 'EM_DIGITACAO' else n.status_sefaz end,', ' order by case when n.cancelada=true or n.status_sefaz='CANCELADA' then 'CANCELADA' when n.status_sefaz='DENEGADA' then 'NEGADA' when n.status_sefaz is null then 'EM_DIGITACAO' else n.status_sefaz end) situacoes from fin_nfe n join fin_faturas f on f.id=n.fatura_id and f.empresa_id=n.empresa_id where f.id=cr.fatura_id and n.empresa_id=cr.empresa_id) nf on true " +
                "where b.empresa_id=:empresa and "+data+" between :inicio and :fim and b.situacao in (:boletos) " + filtroParte +
                "and ((nf.situacoes is null and 'SEM_NOTA' in (:notas)) or (nf.situacoes is not null and exists(select 1 from fin_nfe nx join fin_faturas fx on fx.id=nx.fatura_id and fx.empresa_id=nx.empresa_id where fx.id=cr.fatura_id and nx.empresa_id=cr.empresa_id and (case when nx.cancelada=true or nx.status_sefaz='CANCELADA' then 'CANCELADA' when nx.status_sefaz='DENEGADA' then 'NEGADA' when nx.status_sefaz is null then 'EM_DIGITACAO' else nx.status_sefaz end) in (:notas)))) " +
                "order by b.data_emissao,b.data_vencimento,b.id";
        List<Linha> linhas=jdbc.query(sql,a,(r,n)->new Linha(r.getLong("id"),r.getString("nosso_numero"),r.getString("documento"),r.getString("codigo_parcela"),r.getDate("data_emissao").toLocalDate().format(DATA),r.getDate("data_vencimento").toLocalDate().format(DATA),r.getBigDecimal("valor"),r.getString("situacao_boleto"),r.getString("ocorrencia"),r.getString("banco"),r.getString("devedor"),r.getString("notas"),r.getString("situacoes_nota")));
        BigDecimal total=linhas.stream().map(Linha::valor).reduce(BigDecimal.ZERO,BigDecimal::add); var emp=empresas.findById(empresa).orElseThrow(); String nome=emp.getNomeFantasia()==null||emp.getNomeFantasia().isBlank()?emp.getRazaoSocial():emp.getNomeFantasia(); return new Resultado(empresa,nome==null?"Empresa da sessão":nome,inicio,fim,referencia,linhas,total);
    }
    public record Opcao(Long id,String nome){} public record Opcoes(Long empresaId,String empresa,List<Opcao> clientes,List<Opcao> seguradoras,List<String> situacoesBoleto,List<String> situacoesNota){}
    public record Resultado(Long empresaId,String empresa,LocalDate inicio,LocalDate fim,String referencia,List<Linha> linhas,BigDecimal total){}
    public record Linha(Long id,String nossoNumero,String documento,String parcela,String emissao,String vencimento,BigDecimal valor,String situacaoBoleto,String ocorrencia,String banco,String devedor,String notas,String situacoesNota){Map<String,Object>paraMapa(){Map<String,Object>m=new HashMap<>();m.put("nossoNumero",nossoNumero);m.put("documento",documento);m.put("parcela",parcela);m.put("emissao",emissao);m.put("vencimento",vencimento);m.put("valor",valor);m.put("situacaoBoleto",situacaoBoleto);m.put("ocorrencia",ocorrencia);m.put("banco",banco);m.put("devedor",devedor);m.put("notas",notas);m.put("situacoesNota",situacoesNota);return m;}}
}
