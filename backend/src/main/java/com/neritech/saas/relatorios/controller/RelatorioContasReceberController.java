package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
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
@RequestMapping("/v1/relatorios/contas-receber")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioContasReceberController {
    private static final DateTimeFormatter DATA=DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;private final EmpresaRepository empresas;private final JasperRelatorioService jasper;
    public RelatorioContasReceberController(NamedParameterJdbcTemplate jdbc,EmpresaRepository empresas,JasperRelatorioService jasper){this.jdbc=jdbc;this.empresas=empresas;this.jasper=jasper;}

    @GetMapping("/opcoes")
    public Opcoes opcoes(){long empresa=TenantContext.getCurrentTenant();var e=empresas.findById(empresa).orElseThrow();String nome=e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia();
        var seguradoras=jdbc.query("select id,coalesce(nullif(nome_fantasia,''),razao_social) nome from seguradoras where empresa_id=:empresa and ativo=true order by lower(coalesce(nullif(nome_fantasia,''),razao_social)),id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var documentos=jdbc.query("select id,descricao nome from fin_tipos_documento where empresa_id=:empresa and ativo=true order by lower(descricao),id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var centros=jdbc.query("select id,descricao nome from departamentos_contabio where empresa_id=:empresa and ativo=true order by lower(descricao),id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var contas=jdbc.query("select id,banco_nome||' - Ag. '||agencia||' / Conta '||conta nome from fin_contas_bancarias where empresa_id=:empresa and ativo=true order by principal desc,banco_nome,agencia,conta,id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var planos=jdbc.query("select id,codigo||' - '||nome nome from fin_plano_contas where empresa_id=:empresa and ativo=true and tipo_conta='RECEITA' order by codigo,id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        var clientes=jdbc.query("select id,coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente') nome from cliente where empresa_id=:empresa order by lower(coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente')),id",Map.of("empresa",empresa),(r,n)->new Opcao(r.getLong("id"),r.getString("nome")));
        return new Opcoes(empresa,nome==null?"Empresa atual":nome,seguradoras,documentos,centros,contas,planos,clientes);
    }

    @GetMapping public Resultado consultar(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam(defaultValue="VENCIMENTO")String dataReferencia,
            @RequestParam(required=false)List<String> situacoes,@RequestParam(defaultValue="VENCIMENTO")String modelo,@RequestParam(defaultValue="DEVEDOR")String ordenarPor,
            @RequestParam(defaultValue="false")boolean analitico,@RequestParam(defaultValue="false")boolean paisagem,@RequestParam(defaultValue="false")boolean representatividadeDocumento,
            @RequestParam(required=false)List<Long> seguradoraIds,@RequestParam(required=false)List<Long> tipoDocumentoIds,@RequestParam(required=false)List<Long> centroCustoIds,
            @RequestParam(required=false)List<Long> contaBancariaIds,@RequestParam(required=false)List<Long> planoReceitaIds,@RequestParam(required=false)List<Long> clienteIds,
            @RequestParam(defaultValue="false")boolean ocultarTiposDocumento){return consultarInterno(dataInicio,dataFim,dataReferencia,situacoes,modelo,ordenarPor,analitico,representatividadeDocumento,seguradoraIds,tipoDocumentoIds,centroCustoIds,contaBancariaIds,planoReceitaIds,clienteIds,ocultarTiposDocumento);}

    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,@RequestParam(defaultValue="VENCIMENTO")String dataReferencia,
            @RequestParam(required=false)List<String> situacoes,@RequestParam(defaultValue="VENCIMENTO")String modelo,@RequestParam(defaultValue="DEVEDOR")String ordenarPor,
            @RequestParam(defaultValue="false")boolean analitico,@RequestParam(defaultValue="false")boolean paisagem,@RequestParam(defaultValue="false")boolean representatividadeDocumento,
            @RequestParam(required=false)List<Long> seguradoraIds,@RequestParam(required=false)List<Long> tipoDocumentoIds,@RequestParam(required=false)List<Long> centroCustoIds,
            @RequestParam(required=false)List<Long> contaBancariaIds,@RequestParam(required=false)List<Long> planoReceitaIds,@RequestParam(required=false)List<Long> clienteIds,
            @RequestParam(defaultValue="false")boolean ocultarTiposDocumento){
        Resultado r=consultarInterno(dataInicio,dataFim,dataReferencia,situacoes,modelo,ordenarPor,analitico,representatividadeDocumento,seguradoraIds,tipoDocumentoIds,centroCustoIds,contaBancariaIds,planoReceitaIds,clienteIds,ocultarTiposDocumento);
        Map<String,Object> p=new HashMap<>();p.put("NOME_EMPRESA",r.nomeEmpresa());p.put("PERIODO",dataInicio.format(DATA)+" a "+dataFim.format(DATA));p.put("REFERENCIA",r.dataReferencia());p.put("MODELO",r.modelo());p.put("TOTAL_REGISTROS",r.linhas().size());p.put("TOTAL_NOMINAL",r.totalNominal());p.put("TOTAL_RECEBIDO",r.totalRecebido());p.put("TOTAL_PENDENTE",r.totalPendente());
        List<Map<String,Object>> dados=new ArrayList<>();r.linhas().forEach(l->dados.add(l.paraMapa()));if(representatividadeDocumento)r.resumoDocumentos().forEach(x->dados.add(x.paraMapa()));
        byte[] pdf=jasper.gerarRelatorioPdf(paisagem?"contas_receber_relatorio_paisagem":"contas_receber_relatorio",p,dados);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=contas-a-receber.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,String referenciaInformada,List<String> estadosInformados,String modeloInformado,String ordenarInformado,boolean analitico,boolean resumoDocs,
            List<Long> seguradoras,List<Long> documentos,List<Long> centros,List<Long> contas,List<Long> planos,List<Long> clientes,boolean ocultarDocumentos){
        long empresa=TenantContext.getCurrentTenant();if(inicio==null||fim==null||inicio.isAfter(fim))throw new IllegalArgumentException("Informe um período válido.");
        String referencia=referenciaInformada==null?"":referenciaInformada.toUpperCase(),modelo=modeloInformado==null?"":modeloInformado.toUpperCase(),ordenar=ordenarInformado==null?"":ordenarInformado.toUpperCase();
        if(!List.of("EMISSAO","VENCIMENTO","RECEBIMENTO").contains(referencia))throw new IllegalArgumentException("Data de referência inválida.");
        if(!List.of("EMISSAO","VENCIMENTO","RECEBIMENTO","PLANO").contains(modelo))throw new IllegalArgumentException("Modelo de relatório inválido.");
        if(!List.of("DATA","DESCRICAO","DEVEDOR","CODIGO","PLANO","TIPO_DOCUMENTO").contains(ordenar))throw new IllegalArgumentException("Ordenação inválida.");
        List<String> estados=estadosInformados==null?List.of("ABERTO"):estadosInformados.stream().filter(s->s!=null&&!s.isBlank()).map(String::toUpperCase).distinct().toList();
        if(estados.isEmpty()||estados.stream().anyMatch(s->!List.of("ABERTO","LIQUIDADO").contains(s)))throw new IllegalArgumentException("Selecione Em aberto, Liquidado ou ambos.");
        String data=switch(referencia){case "EMISSAO"->"cr.data_emissao";case "RECEBIMENTO"->"rec.data_recebimento";default->"cr.data_vencimento";};
        String grupo=switch(modelo){case "EMISSAO"->"cr.data_emissao::text";case "RECEBIMENTO"->"rec.data_recebimento::text";case "PLANO"->"coalesce(pc.codigo||' - '||pc.nome,'Sem plano de contas')";default->"cr.data_vencimento::text";};
        String order=switch(ordenar){case "DATA"->data;case "DESCRICAO"->"cr.descricao";case "DEVEDOR"->"coalesce(seg.nome_fantasia,seg.razao_social,cl.nome_completo,cl.nome_fantasia,cl.razao_social,'')";case "CODIGO"->"cr.numero_titulo";case "PLANO"->"coalesce(pc.codigo,'')";default->"coalesce(td.descricao,'')";};
        StringBuilder where=new StringBuilder(" where cr.empresa_id=:empresa and ").append(data).append(" between :inicio and :fim and coalesce(cr.status,'ABERTO')<>'CANCELADO'");
        if(referencia.equals("RECEBIMENTO"))where.append(" and rec.data_recebimento is not null");
        if(estados.contains("ABERTO")&&estados.contains("LIQUIDADO"))where.append(" and coalesce(cr.status,'ABERTO') in ('ABERTO','VENCIDO','PROTESTADO','PARCIALMENTE_PAGO','PARCELADO','PAGO')");else if(estados.contains("LIQUIDADO"))where.append(" and cr.status='PAGO'");else where.append(" and coalesce(cr.status,'ABERTO') in ('ABERTO','VENCIDO','PROTESTADO','PARCIALMENTE_PAGO','PARCELADO')");
        var args=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim);
        filtrar(where,args,"cr.seguradora_id","seguradoras",seguradoras);filtrar(where,args,"cr.centro_custo_id","centros",centros);filtrar(where,args,"cr.conta_bancaria_id","contas",contas);filtrar(where,args,"cr.plano_contas_id","planos",planos);filtrar(where,args,"cr.cliente_id","clientes",clientes);
        if(documentos!=null&&!documentos.isEmpty()){if(ocultarDocumentos){where.append(" and (cr.tipo_documento_id is null or cr.tipo_documento_id not in (:documentos))");args.addValue("documentos",documentos);}else{where.append(" and cr.tipo_documento_id in (:documentos)");args.addValue("documentos",documentos);}}
        String sql="""
            select cr.id,cr.numero_titulo,coalesce(cr.descricao,'') descricao,
                   case when cr.tipo_favorecido='SEGURADORA' then coalesce(seg.nome_fantasia,seg.razao_social,'Seguradora') else coalesce(cl.nome_completo,cl.nome_fantasia,cl.razao_social,'Cliente não informado') end devedor,
                   coalesce(td.descricao,cr.tipo_titulo,'') tipo_documento,cr.data_emissao,cr.data_vencimento,rec.data_recebimento,
                   coalesce(cr.valor_nominal,0) valor_nominal,coalesce(rec.valor_recebido,cr.valor_pago,0) valor_recebido,
                   coalesce(cr.valor_pendente,greatest(coalesce(cr.valor_nominal,0)-coalesce(cr.valor_pago,0),0)) valor_pendente,
                   coalesce(cr.valor_tarifa,0) tarifa,coalesce(pc.codigo||' - '||pc.nome,'') plano,
                   coalesce(cb.banco_nome||' - '||cb.agencia||' / '||cb.conta,'') conta_bancaria,
                   coalesce(cr.status,'ABERTO') status,%s grupo
              from fin_contas_receber cr
              left join lateral(select max(rt.data_recebimento) data_recebimento,sum(rt.valor_recebido) valor_recebido from fin_recebimentos_titulos rt where rt.conta_receber_id=cr.id and rt.empresa_id=cr.empresa_id) rec on true
              left join cliente cl on cl.id=cr.cliente_id and cl.empresa_id=cr.empresa_id
              left join seguradoras seg on seg.id=cr.seguradora_id and seg.empresa_id=cr.empresa_id
              left join fin_tipos_documento td on td.id=cr.tipo_documento_id and td.empresa_id=cr.empresa_id
              left join fin_plano_contas pc on pc.id=cr.plano_contas_id and pc.empresa_id=cr.empresa_id
              left join fin_contas_bancarias cb on cb.id=cr.conta_bancaria_id and cb.empresa_id=cr.empresa_id
             %s order by grupo,%s,cr.id
            """.formatted(grupo,where,order);
        List<Linha> base=jdbc.query(sql,args,(r,n)->new Linha(r.getLong("id"),r.getString("numero_titulo"),r.getString("descricao"),r.getString("devedor"),r.getString("tipo_documento"),data(r.getDate("data_emissao")),data(r.getDate("data_vencimento")),data(r.getDate("data_recebimento")),r.getBigDecimal("valor_nominal"),r.getBigDecimal("valor_recebido"),r.getBigDecimal("valor_pendente"),r.getBigDecimal("tarifa"),r.getString("plano"),r.getString("conta_bancaria"),"PAGO".equals(r.getString("status"))?"Liquidado":"Em aberto",r.getString("grupo"),"TITULO"));
        List<Linha> linhas=analitico?base:consolidar(base);BigDecimal nominal=base.stream().map(Linha::valorNominal).reduce(BigDecimal.ZERO,BigDecimal::add),recebido=base.stream().map(Linha::valorRecebido).reduce(BigDecimal.ZERO,BigDecimal::add),pendente=base.stream().map(Linha::valorPendente).reduce(BigDecimal.ZERO,BigDecimal::add);
        List<ResumoDocumento> resumos=List.of();if(resumoDocs){BigDecimal total=base.stream().map(Linha::valorRecebido).reduce(BigDecimal.ZERO,BigDecimal::add);Map<String,List<Linha>> agrupado=base.stream().collect(java.util.stream.Collectors.groupingBy(l->l.tipoDocumento().isBlank()?"Sem tipo de documento":l.tipoDocumento(),java.util.TreeMap::new,java.util.stream.Collectors.toList()));resumos=agrupado.entrySet().stream().map(e->{BigDecimal v=e.getValue().stream().map(Linha::valorRecebido).reduce(BigDecimal.ZERO,BigDecimal::add),t=e.getValue().stream().map(Linha::tarifa).reduce(BigDecimal.ZERO,BigDecimal::add);BigDecimal pct=total.signum()==0?BigDecimal.ZERO:v.multiply(BigDecimal.valueOf(100)).divide(total,2,RoundingMode.HALF_UP);return new ResumoDocumento(e.getKey(),v,t,pct);}).toList();}
        var cadastro=empresas.findById(empresa).orElseThrow();String nome=cadastro.getNomeFantasia()==null||cadastro.getNomeFantasia().isBlank()?cadastro.getRazaoSocial():cadastro.getNomeFantasia();return new Resultado(empresa,nome,referencia,modelo,linhas,resumos,nominal,recebido,pendente);
    }
    private static List<Linha> consolidar(List<Linha> base){Map<String,List<Linha>> grupos=base.stream().collect(java.util.stream.Collectors.groupingBy(Linha::grupo,java.util.LinkedHashMap::new,java.util.stream.Collectors.toList()));return grupos.entrySet().stream().map(e->{List<Linha> v=e.getValue();Linha x=v.get(0);return new Linha(-1L,"",x.grupo(),"", "", "","","",soma(v,Linha::valorNominal),soma(v,Linha::valorRecebido),soma(v,Linha::valorPendente),soma(v,Linha::tarifa),x.plano(),x.contaBancaria(),"Consolidado",e.getKey(),"CONSOLIDADO");}).toList();}
    private static BigDecimal soma(List<Linha> linhas,java.util.function.Function<Linha,BigDecimal> fn){return linhas.stream().map(fn).reduce(BigDecimal.ZERO,BigDecimal::add);}
    private static void filtrar(StringBuilder w,MapSqlParameterSource p,String c,String n,List<Long> ids){if(ids!=null&&!ids.isEmpty()){w.append(" and ").append(c).append(" in (:").append(n).append(")");p.addValue(n,ids);}}
    private static String data(java.sql.Date d){return d==null?"":d.toLocalDate().format(DATA);}
    public record Opcao(Long id,String nome){}
    public record Opcoes(Long empresaId,String empresa,List<Opcao> seguradoras,List<Opcao> documentos,List<Opcao> centros,List<Opcao> contas,List<Opcao> planos,List<Opcao> clientes){}
    public record Resultado(Long empresaId,String nomeEmpresa,String dataReferencia,String modelo,List<Linha> linhas,List<ResumoDocumento> resumoDocumentos,BigDecimal totalNominal,BigDecimal totalRecebido,BigDecimal totalPendente){}
    public record ResumoDocumento(String tipoDocumento,BigDecimal valorRecebido,BigDecimal tarifa,BigDecimal representatividade){Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("tipoLinha","RESUMO_DOCUMENTO");m.put("tipoDocumento",tipoDocumento);m.put("valorRecebido",valorRecebido);m.put("tarifa",tarifa);m.put("representatividade",representatividade);m.put("numeroTitulo","");m.put("descricao","Representatividade por tipo de documento");m.put("devedor","");m.put("dataVencimento","");m.put("valorNominal",BigDecimal.ZERO);m.put("valorPendente",BigDecimal.ZERO);m.put("status","");m.put("grupo","");return m;}}
    public record Linha(Long id,String numeroTitulo,String descricao,String devedor,String tipoDocumento,String dataEmissao,String dataVencimento,String dataRecebimento,BigDecimal valorNominal,BigDecimal valorRecebido,BigDecimal valorPendente,BigDecimal tarifa,String plano,String contaBancaria,String status,String grupo,String tipoLinha){Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("tipoLinha",tipoLinha);m.put("numeroTitulo",numeroTitulo);m.put("descricao",descricao);m.put("devedor",devedor);m.put("tipoDocumento",tipoDocumento);m.put("dataEmissao",dataEmissao);m.put("dataVencimento",dataVencimento);m.put("dataRecebimento",dataRecebimento);m.put("valorNominal",valorNominal);m.put("valorRecebido",valorRecebido);m.put("valorPendente",valorPendente);m.put("tarifa",tarifa);m.put("plano",plano);m.put("contaBancaria",contaBancaria);m.put("representatividade",BigDecimal.ZERO);m.put("status",status);m.put("grupo",grupo);return m;}}
}
