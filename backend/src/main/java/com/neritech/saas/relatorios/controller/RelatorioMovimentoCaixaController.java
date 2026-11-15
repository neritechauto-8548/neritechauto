package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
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
@RequestMapping("/v1/relatorios/movimento-caixa")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioMovimentoCaixaController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioMovimentoCaixaController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow();
        String nome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank() ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        var contas = jdbc.query("select id,banco_nome||' - Ag. '||agencia||' / Conta '||conta nome from contas_bancarias where empresa_id=:empresa and coalesce(ativo,true)=true order by banco_nome,agencia,conta,id", Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var documentos = jdbc.query("select id,descricao nome from fin_tipos_documento where empresa_id=:empresa and ativo=true order by descricao,id", Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var planos = jdbc.query("select id,codigo,nome from fin_plano_contas where empresa_id=:empresa and ativo=true order by codigo,id", Map.of("empresa", empresaId), (r,n) -> new Plano(r.getLong("id"), r.getString("codigo"), r.getString("nome")));
        return new Opcoes(empresaId, nome == null ? "Empresa da sessão" : nome, contas, documentos, planos);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="LANCAMENTO") String dataReferencia,
            @RequestParam(defaultValue="GERAL") String modelo,
            @RequestParam(defaultValue="GERAL") String tipoMovimento,
            @RequestParam(defaultValue="false") boolean naoExibirSaldoAnterior,
            @RequestParam(defaultValue="false") boolean naoContabilizarEstorno,
            @RequestParam(required=false) List<Long> contaBancariaIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds,
            @RequestParam(required=false) List<Long> planoIds) {
        return consultarInterno(dataInicio,dataFim,dataReferencia,modelo,tipoMovimento,naoExibirSaldoAnterior,naoContabilizarEstorno,contaBancariaIds,tipoDocumentoIds,planoIds);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="LANCAMENTO") String dataReferencia, @RequestParam(defaultValue="GERAL") String modelo,
            @RequestParam(defaultValue="GERAL") String tipoMovimento, @RequestParam(defaultValue="false") boolean naoExibirSaldoAnterior,
            @RequestParam(defaultValue="false") boolean naoContabilizarEstorno, @RequestParam(required=false) List<Long> contaBancariaIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds, @RequestParam(required=false) List<Long> planoIds) {
        Resultado r=consultarInterno(dataInicio,dataFim,dataReferencia,modelo,tipoMovimento,naoExibirSaldoAnterior,naoContabilizarEstorno,contaBancariaIds,tipoDocumentoIds,planoIds);
        Map<String,Object> p=new HashMap<>(); p.put("NOME_EMPRESA",r.empresa()); p.put("PERIODO",r.dataInicio().format(DATA)+" a "+r.dataFim().format(DATA));
        p.put("REFERENCIA",rotuloReferencia(r.dataReferencia())); p.put("MODELO",r.modelo()); p.put("TIPO_MOVIMENTO",r.tipoMovimento());
        p.put("TOTAL_ENTRADAS",r.totalEntradas()); p.put("TOTAL_SAIDAS",r.totalSaidas()); p.put("SALDO_PERIODO",r.saldoPeriodo());
        p.put("SALDO_ANTERIOR",r.saldoAnterior()==null?BigDecimal.ZERO:r.saldoAnterior()); p.put("SALDO_ANTERIOR_DISPONIVEL",r.saldoAnterior()!=null); p.put("TOTAL_LINHAS",r.linhas().size());
        p.put("EXIBIR_SALDO_ANTERIOR",!naoExibirSaldoAnterior); p.put("INCLUIR_ESTORNOS",!naoContabilizarEstorno);
        byte[] pdf=jasper.gerarRelatorioPdf("movimento_caixa_relatorio",p,r.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=movimento-de-caixa.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @GetMapping(value="/csv", produces="text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> csv(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="LANCAMENTO") String dataReferencia,@RequestParam(defaultValue="GERAL") String modelo,
            @RequestParam(defaultValue="GERAL") String tipoMovimento,@RequestParam(defaultValue="false") boolean naoExibirSaldoAnterior,
            @RequestParam(defaultValue="false") boolean naoContabilizarEstorno,@RequestParam(required=false) List<Long> contaBancariaIds,
            @RequestParam(required=false) List<Long> tipoDocumentoIds,@RequestParam(required=false) List<Long> planoIds) {
        if(dataInicio==null||dataFim==null||dataInicio.plusMonths(6).isBefore(dataFim)) throw new IllegalArgumentException("A exportação CSV aceita períodos de até seis meses.");
        Resultado r=consultarInterno(dataInicio,dataFim,dataReferencia,modelo,tipoMovimento,naoExibirSaldoAnterior,naoContabilizarEstorno,contaBancariaIds,tipoDocumentoIds,planoIds);
        StringBuilder csv=new StringBuilder("\ufeffConta bancária;Data;Tipo;Descrição;Documento;Tipo de documento;Plano de contas;Entrada;Saída;Saldo do movimento");
        if(!naoContabilizarEstorno)csv.append(";Movimentação estornada"); csv.append("\r\n");
        for(Linha l:r.linhas()){csv.append(c(l.contaBancaria())).append(';').append(c(l.data())).append(';').append(c(l.tipo())).append(';').append(c(l.descricao())).append(';').append(c(l.documento())).append(';').append(c(l.tipoDocumento())).append(';').append(c(l.plano())).append(';').append(l.entrada()).append(';').append(l.saida()).append(';').append(l.saldoMovimento());if(!naoContabilizarEstorno)csv.append(';').append(l.estornada()?"Sim":"Não");csv.append("\r\n");}
        csv.append("Totais;;;;;;;").append(r.totalEntradas()).append(';').append(r.totalSaidas()).append(';').append(r.saldoPeriodo());
        if(!naoContabilizarEstorno)csv.append(';').append(r.quantidadeEstornada());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=movimento-de-caixa.csv").contentType(MediaType.parseMediaType("text/csv;charset=UTF-8")).body(csv.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,String dataReferenciaInformada,String modeloInformado,String tipoInformado,
            boolean ocultarSaldoAnterior,boolean naoContabilizarEstorno,List<Long> contaIds,List<Long> documentoIds,List<Long> planoIds) {
        long empresaId=TenantContext.getCurrentTenant();
        if(inicio==null||fim==null||inicio.isAfter(fim))throw new IllegalArgumentException("Informe um período válido.");
        String referencia=dataReferenciaInformada==null?"":dataReferenciaInformada.toUpperCase();
        String modelo=modeloInformado==null?"":modeloInformado.toUpperCase(); String tipo=tipoInformado==null?"":tipoInformado.toUpperCase();
        if(!List.of("LANCAMENTO","CONCILIACAO").contains(referencia))throw new IllegalArgumentException("Data de referência inválida.");
        if(!List.of("GERAL","PLANO_CONTAS").contains(modelo))throw new IllegalArgumentException("Modelo de agrupamento inválido.");
        if(!List.of("GERAL","TARIFAS").contains(tipo))throw new IllegalArgumentException("Tipo de movimento inválido.");
        if(contaIds==null||contaIds.isEmpty())throw new IllegalArgumentException("Selecione ao menos uma conta bancária.");
        String dataSql=referencia.equals("CONCILIACAO")?"fc.data_conciliacao::date":"fc.data_movimentacao";
        StringBuilder where=new StringBuilder(" where fc.empresa_id=:empresa and "+dataSql+" between :inicio and :fim");
        MapSqlParameterSource args=new MapSqlParameterSource().addValue("empresa",empresaId).addValue("inicio",inicio).addValue("fim",fim).addValue("contas",contaIds);
        where.append(" and fc.conta_bancaria_id in (:contas)");
        if(referencia.equals("CONCILIACAO"))where.append(" and coalesce(fc.conciliado,false)=true and fc.data_conciliacao is not null");
        if(tipo.equals("TARIFAS"))where.append(" and coalesce(fc.tarifa,0)>0");
        if(documentoIds!=null&&!documentoIds.isEmpty()){where.append(" and fc.tipo_documento_id in (:documentos)");args.addValue("documentos",documentoIds);}
        if(planoIds!=null&&!planoIds.isEmpty()){where.append(" and fc.plano_contas_id in (:planos)");args.addValue("planos",planoIds);}
        String sql="select fc.id,fc.conta_bancaria_id,coalesce(cb.banco_nome||' - '||cb.agencia||' / '||cb.conta,'') conta,fc.data_movimentacao,fc.data_conciliacao,fc.tipo_movimentacao,coalesce(fc.descricao,'') descricao,coalesce(fc.documento_numero,'') documento,coalesce(td.descricao,fc.documento_tipo,'') tipo_documento,coalesce(pc.codigo,'') codigo_plano,coalesce(pc.nome,'Sem plano de contas') plano,coalesce(fc.valor,0) valor,coalesce(fc.tarifa,0) tarifa,coalesce(fc.estornado,false) estornado,fc.estorno_de_id,fc.saldo_anterior,fc.saldo_atual from fin_fluxo_caixa fc left join contas_bancarias cb on cb.id=fc.conta_bancaria_id and cb.empresa_id=fc.empresa_id left join fin_tipos_documento td on td.id=fc.tipo_documento_id and td.empresa_id=fc.empresa_id left join fin_plano_contas pc on pc.id=fc.plano_contas_id and pc.empresa_id=fc.empresa_id"+where+" order by "+dataSql+",fc.conta_bancaria_id,fc.id";
        List<Linha> linhas=new ArrayList<>();
        jdbc.query(sql,args,(org.springframework.jdbc.core.RowCallbackHandler)rs->{
            boolean tarifa=tipo.equals("TARIFAS"); boolean entrada="ENTRADA".equals(rs.getString("tipo_movimentacao"));
            BigDecimal valor=tarifa?rs.getBigDecimal("tarifa"):rs.getBigDecimal("valor");
            boolean estornada=rs.getBoolean("estornado")||rs.getObject("estorno_de_id")!=null;
            BigDecimal entradaValor=entrada&&!tarifa?valor:BigDecimal.ZERO,saidaValor=(!entrada||tarifa)?valor:BigDecimal.ZERO;
            LocalDate data=referencia.equals("CONCILIACAO")?(rs.getTimestamp("data_conciliacao")==null?null:rs.getTimestamp("data_conciliacao").toLocalDateTime().toLocalDate()):rs.getDate("data_movimentacao").toLocalDate();
            String grupo=modelo.equals("PLANO_CONTAS")?(rs.getString("codigo_plano")+" — "+rs.getString("plano")):"Geral";
            linhas.add(new Linha(rs.getLong("id"),grupo,rs.getString("conta"),data==null?"":data.format(DATA),tarifa?"Tarifa":rs.getString("tipo_movimentacao"),rs.getString("descricao"),rs.getString("documento"),rs.getString("tipo_documento"),rs.getString("codigo_plano"),rs.getString("plano"),entradaValor,saidaValor,rs.getBigDecimal("saldo_anterior"),rs.getBigDecimal("saldo_atual"),estornada,!naoContabilizarEstorno||!estornada));
        });
        BigDecimal entradas=linhas.stream().filter(Linha::contabiliza).map(Linha::entrada).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal saidas=linhas.stream().filter(Linha::contabiliza).map(Linha::saida).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal saldoAnterior=ocultarSaldoAnterior?null:saldoAnterior(inicio,empresaId,contaIds);
        var empresa=empresas.findById(empresaId).orElseThrow();String nome=empresa.getNomeFantasia()==null||empresa.getNomeFantasia().isBlank()?empresa.getRazaoSocial():empresa.getNomeFantasia();
        return new Resultado(empresaId,nome==null?"Empresa da sessão":nome,inicio,fim,referencia,modelo,tipo,ocultarSaldoAnterior,naoContabilizarEstorno,linhas,entradas,saidas,entradas.subtract(saidas),saldoAnterior==null?null:saldoAnterior.add(entradas).subtract(saidas),saldoAnterior,linhas.stream().filter(Linha::estornada).count());
    }

    private BigDecimal saldoAnterior(LocalDate inicio,long empresaId,List<Long> contas) {
        var args=new MapSqlParameterSource().addValue("empresa",empresaId).addValue("contas",contas).addValue("inicio",inicio);
        List<BigDecimal> saldos=jdbc.query("select distinct on (fc.conta_bancaria_id) fc.saldo_atual from fin_fluxo_caixa fc where fc.empresa_id=:empresa and fc.conta_bancaria_id in (:contas) and fc.data_movimentacao<:inicio order by fc.conta_bancaria_id,fc.data_movimentacao desc,fc.id desc",args,(r,n)->r.getBigDecimal(1));
        if(saldos.isEmpty()||saldos.stream().anyMatch(java.util.Objects::isNull))return null;
        return saldos.stream().reduce(BigDecimal.ZERO,BigDecimal::add);
    }

    private static String rotuloReferencia(String valor){return valor.equals("CONCILIACAO")?"Conciliação":"Lançamento";}
    private static String c(String v){return "\""+String.valueOf(v==null?"":v).replace("\"","\"\"")+"\"";}
    public record Opcao(Long id,String nome){}
    public record Plano(Long id,String codigo,String nome){}
    public record Opcoes(Long empresaId,String empresa,List<Opcao> contasBancarias,List<Opcao> tiposDocumento,List<Plano> planos){}
    public record Resultado(Long empresaId,String empresa,LocalDate dataInicio,LocalDate dataFim,String dataReferencia,String modelo,String tipoMovimento,boolean saldoAnteriorOculto,boolean estornosNaoContabilizados,List<Linha> linhas,BigDecimal totalEntradas,BigDecimal totalSaidas,BigDecimal saldoPeriodo,BigDecimal saldoAtual,BigDecimal saldoAnterior,long quantidadeEstornada){}
    public record Linha(Long id,String grupo,String contaBancaria,String data,String tipo,String descricao,String documento,String tipoDocumento,String codigoPlano,String plano,BigDecimal entrada,BigDecimal saida,BigDecimal saldoAnterior,BigDecimal saldoAtual,boolean estornada,boolean contabiliza){
        public BigDecimal saldoMovimento(){return entrada.subtract(saida);} Map<String,Object> paraMapa(){Map<String,Object>m=new HashMap<>();m.put("grupo",grupo);m.put("contaBancaria",contaBancaria);m.put("data",data);m.put("tipo",tipo);m.put("descricao",descricao);m.put("documento",documento);m.put("tipoDocumento",tipoDocumento);m.put("codigoPlano",codigoPlano);m.put("plano",plano);m.put("entrada",entrada);m.put("saida",saida);m.put("saldoMovimento",saldoMovimento());m.put("estornada",estornada);m.put("contabiliza",contabiliza);return m;}
    }
}
