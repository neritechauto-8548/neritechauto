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
@RequestMapping("/v1/relatorios/contas-pagar")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioContasPagarController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioContasPagarController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa = TenantContext.getCurrentTenant();
        var cadastroEmpresa = empresas.findById(empresa).orElseThrow();
        String nomeEmpresa = cadastroEmpresa.getNomeFantasia() == null || cadastroEmpresa.getNomeFantasia().isBlank()
            ? cadastroEmpresa.getRazaoSocial() : cadastroEmpresa.getNomeFantasia();
        var planos = jdbc.query("select id,codigo||' - '||nome nome from fin_plano_contas where empresa_id=:empresa and ativo=true and tipo_conta='DESPESA' order by codigo,id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var documentos = jdbc.query("select id,descricao nome from fin_tipos_documento where empresa_id=:empresa and ativo=true order by lower(descricao),id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var centros = jdbc.query("select id,descricao nome from departamentos_contabio where empresa_id=:empresa and ativo=true order by lower(descricao),id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var contas = jdbc.query("select id,banco_nome||' - Ag. '||agencia||' / Conta '||conta nome from fin_contas_bancarias where empresa_id=:empresa and ativo=true order by principal desc,banco_nome,agencia,conta,id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var fornecedores = jdbc.query("select id,coalesce(nullif(nome_fantasia,''),razao_social) nome from fornecedores where empresa_id=:empresa and ativo=true order by lower(coalesce(nullif(nome_fantasia,''),razao_social)),id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa and coalesce(status,'ATIVO') not in ('INATIVO','DESLIGADO') order by lower(nome_completo),id",
            Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(empresa, nomeEmpresa == null ? "Empresa atual" : nomeEmpresa, planos, documentos, centros, contas, fornecedores, funcionarios);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="EMISSAO") String dataReferencia,
            @RequestParam(required=false) List<String> situacoes,
            @RequestParam(defaultValue="EMISSAO") String modelo,
            @RequestParam(defaultValue="false") boolean paisagem,
            @RequestParam(required=false) List<Long> planoIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds,
            @RequestParam(required=false) List<Long> centroCustoIds,
            @RequestParam(required=false) List<Long> contaBancariaIds,
            @RequestParam(required=false) List<Long> fornecedorIds,
            @RequestParam(required=false) List<Long> funcionarioIds) {
        return consultarInterno(dataInicio,dataFim,dataReferencia,situacoes,modelo,planoIds,tipoDocumentoIds,centroCustoIds,contaBancariaIds,fornecedorIds,funcionarioIds);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="EMISSAO") String dataReferencia,
            @RequestParam(required=false) List<String> situacoes,
            @RequestParam(defaultValue="EMISSAO") String modelo,
            @RequestParam(defaultValue="false") boolean paisagem,
            @RequestParam(required=false) List<Long> planoIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds,
            @RequestParam(required=false) List<Long> centroCustoIds,
            @RequestParam(required=false) List<Long> contaBancariaIds,
            @RequestParam(required=false) List<Long> fornecedorIds,
            @RequestParam(required=false) List<Long> funcionarioIds) {
        Resultado resultado=consultarInterno(dataInicio,dataFim,dataReferencia,situacoes,modelo,planoIds,tipoDocumentoIds,centroCustoIds,contaBancariaIds,fornecedorIds,funcionarioIds);
        Map<String,Object> parametros=new HashMap<>();
        parametros.put("NOME_EMPRESA",resultado.nomeEmpresa());
        parametros.put("PERIODO",dataInicio.format(DATA)+" a "+dataFim.format(DATA));
        parametros.put("REFERENCIA",rotuloReferencia(resultado.dataReferencia()));
        parametros.put("MODELO",rotuloModelo(resultado.modelo()));
        parametros.put("TOTAL_REGISTROS",resultado.linhas().size());
        parametros.put("TOTAL_NOMINAL",resultado.totalNominal());
        parametros.put("TOTAL_PAGO",resultado.totalPago());
        parametros.put("TOTAL_PENDENTE",resultado.totalPendente());
        byte[] arquivo=jasper.gerarRelatorioPdf(paisagem?"contas_pagar_relatorio_paisagem":"contas_pagar_relatorio",parametros,resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=contas-a-pagar.pdf").contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,String referenciaInformada,List<String> situacoesInformadas,String modeloInformado,
            List<Long> planoIds,List<Long> documentos,List<Long> centros,List<Long> contas,List<Long> fornecedores,List<Long> funcionarios) {
        long empresa=TenantContext.getCurrentTenant();
        if(inicio==null||fim==null||inicio.isAfter(fim)) throw new IllegalArgumentException("Informe um período válido.");
        String referencia=referenciaInformada==null?"":referenciaInformada.toUpperCase();
        String modelo=modeloInformado==null?"":modeloInformado.toUpperCase();
        if(!List.of("EMISSAO","VENCIMENTO","PAGAMENTO").contains(referencia)) throw new IllegalArgumentException("Data de referência inválida.");
        if(!List.of("EMISSAO","VENCIMENTO","PAGAMENTO","PLANO","CONTA").contains(modelo)) throw new IllegalArgumentException("Modelo de organização inválido.");
        List<String> situacoes=situacoesInformadas==null?List.of("ABERTO"):situacoesInformadas.stream().filter(s->s!=null&&!s.isBlank()).map(String::toUpperCase).distinct().toList();
        if(situacoes.isEmpty()||situacoes.stream().anyMatch(s->!List.of("ABERTO","LIQUIDADO").contains(s))) throw new IllegalArgumentException("Selecione Em aberto, Liquidado ou ambos.");
        String colunaData=switch(referencia){case "VENCIMENTO"->"cp.data_vencimento";case "PAGAMENTO"->"cp.data_pagamento";default->"cp.data_emissao";};
        String colunaGrupo=switch(modelo){case "VENCIMENTO"->"cp.data_vencimento::text";case "PAGAMENTO"->"cp.data_pagamento::text";case "PLANO"->"coalesce(pc.codigo||' - '||pc.nome,'Sem plano de contas')";case "CONTA"->"coalesce(cb.banco_nome||' - '||cb.agencia||' / '||cb.conta,'Sem conta bancária')";default->"cp.data_emissao::text";};
        StringBuilder where=new StringBuilder(" where cp.empresa_id=:empresa and ").append(colunaData).append(" between :inicio and :fim and coalesce(cp.status,'ABERTO')<>'CANCELADO'");
        if(referencia.equals("PAGAMENTO")) where.append(" and cp.data_pagamento is not null");
        if(situacoes.contains("ABERTO")&&situacoes.contains("LIQUIDADO")) where.append(" and coalesce(cp.status,'ABERTO') in ('ABERTO','VENCIDO','PROTESTADO','PARCIALMENTE_PAGO','PARCELADO','PAGO')");
        else if(situacoes.contains("LIQUIDADO")) where.append(" and cp.status='PAGO'");
        else where.append(" and coalesce(cp.status,'ABERTO') in ('ABERTO','VENCIDO','PROTESTADO','PARCIALMENTE_PAGO','PARCELADO')");
        var args=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim);
        filtrar(where,args,"cp.plano_contas_id","planos",planoIds);
        filtrar(where,args,"cp.tipo_documento_id","documentos",documentos);
        filtrar(where,args,"cp.centro_custo_id","centros",centros);
        filtrar(where,args,"cp.conta_bancaria_id","contas",contas);
        if(fornecedores!=null&&!fornecedores.isEmpty()){where.append(" and cp.fornecedor_id in (:fornecedores)");args.addValue("fornecedores",fornecedores);}
        if(funcionarios!=null&&!funcionarios.isEmpty()){where.append(" and cp.funcionario_id in (:funcionarios)");args.addValue("funcionarios",funcionarios);}
        String sql="""
            select cp.id,cp.numero_titulo,coalesce(cp.descricao,'') descricao,
                   case when cp.tipo_favorecido='FUNCIONARIO' then coalesce(f.nome_completo,'Funcionário') else coalesce(nullif(forn.nome_fantasia,''),forn.razao_social,'Fornecedor') end favorecido,
                   coalesce(td.descricao,cp.tipo_titulo,'') tipo_documento,cp.data_emissao,cp.data_vencimento,cp.data_pagamento,
                   coalesce(cp.valor_nominal,0) valor_nominal,coalesce(cp.valor_pago,0) valor_pago,
                   coalesce(cp.valor_pendente,greatest(coalesce(cp.valor_nominal,0)-coalesce(cp.valor_pago,0),0)) valor_pendente,
                   coalesce(pc.codigo||' - '||pc.nome,'') plano_contas,
                   coalesce(cb.banco_nome||' - Ag. '||cb.agencia||' / Conta '||cb.conta,'') conta_bancaria,
                   cp.status, %s grupo
              from fin_contas_pagar cp
              left join fornecedores forn on forn.id=cp.fornecedor_id and forn.empresa_id=cp.empresa_id
              left join funcionarios f on f.id=cp.funcionario_id and f.empresa_id=cp.empresa_id
              left join fin_tipos_documento td on td.id=cp.tipo_documento_id and td.empresa_id=cp.empresa_id
              left join fin_plano_contas pc on pc.id=cp.plano_contas_id and pc.empresa_id=cp.empresa_id
              left join fin_contas_bancarias cb on cb.id=cp.conta_bancaria_id and cb.empresa_id=cp.empresa_id
             %s
             order by grupo, %s, cp.numero_titulo, cp.id
            """.formatted(colunaGrupo,where,colunaData);
        List<Linha> linhas=jdbc.query(sql,args,(r,n)->new Linha(r.getLong("id"),r.getString("numero_titulo"),r.getString("descricao"),r.getString("favorecido"),r.getString("tipo_documento"),data(r.getDate("data_emissao")),data(r.getDate("data_vencimento")),data(r.getDate("data_pagamento")),r.getBigDecimal("valor_nominal"),r.getBigDecimal("valor_pago"),r.getBigDecimal("valor_pendente"),r.getString("plano_contas"),r.getString("conta_bancaria"),"PAGO".equals(r.getString("status"))?"Liquidado":"Em aberto",r.getString("grupo")));
        BigDecimal nominal=linhas.stream().map(Linha::valorNominal).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal pago=linhas.stream().map(Linha::valorPago).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal pendente=linhas.stream().map(Linha::valorPendente).reduce(BigDecimal.ZERO,BigDecimal::add);
        var cadastro=empresas.findById(empresa).orElseThrow();String nome=cadastro.getNomeFantasia()==null||cadastro.getNomeFantasia().isBlank()?cadastro.getRazaoSocial():cadastro.getNomeFantasia();
        return new Resultado(empresa,nome,inicio,fim,referencia,modelo,linhas,nominal,pago,pendente);
    }

    private static void filtrar(StringBuilder where,MapSqlParameterSource args,String coluna,String nome,List<Long> ids){if(ids!=null&&!ids.isEmpty()){where.append(" and ").append(coluna).append(" in (:").append(nome).append(")");args.addValue(nome,ids);}}
    private static String data(java.sql.Date data){return data==null?"":data.toLocalDate().format(DATA);}
    private static String rotuloReferencia(String v){return switch(v){case "VENCIMENTO"->"Vencimento";case "PAGAMENTO"->"Pagamento";default->"Emissão";};}
    private static String rotuloModelo(String v){return switch(v){case "VENCIMENTO"->"Por vencimento";case "PAGAMENTO"->"Por pagamento";case "PLANO"->"Por plano de contas";case "CONTA"->"Por conta bancária";default->"Por emissão";};}
    public record Opcao(Long id,String nome){}
    public record Opcoes(Long empresaId,String empresa,List<Opcao> planos,List<Opcao> documentos,List<Opcao> centros,List<Opcao> contas,List<Opcao> fornecedores,List<Opcao> funcionarios){}
    public record Resultado(Long empresaId,String nomeEmpresa,LocalDate dataInicio,LocalDate dataFim,String dataReferencia,String modelo,List<Linha> linhas,BigDecimal totalNominal,BigDecimal totalPago,BigDecimal totalPendente){}
    public record Linha(Long id,String numeroTitulo,String descricao,String favorecido,String tipoDocumento,String dataEmissao,String dataVencimento,String dataPagamento,BigDecimal valorNominal,BigDecimal valorPago,BigDecimal valorPendente,String planoContas,String contaBancaria,String status,String grupo){
        Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("id",id);m.put("numeroTitulo",numeroTitulo);m.put("descricao",descricao);m.put("favorecido",favorecido);m.put("tipoDocumento",tipoDocumento);m.put("dataEmissao",dataEmissao);m.put("dataVencimento",dataVencimento);m.put("dataPagamento",dataPagamento);m.put("valorNominal",valorNominal);m.put("valorPago",valorPago);m.put("valorPendente",valorPendente);m.put("planoContas",planoContas);m.put("contaBancaria",contaBancaria);m.put("status",status);m.put("grupo",grupo);return m;}
    }
}
