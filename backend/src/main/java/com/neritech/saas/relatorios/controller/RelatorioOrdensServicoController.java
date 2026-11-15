package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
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

/** Consulta tenant-scoped de ordens para o relatório analítico Total por OS. */
@RestController
@RequestMapping("/v1/relatorios/ordens-servico")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioOrdensServicoController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> TIPOS = List.of("ORCAMENTO", "GARANTIA", "REPARO", "CORTESIA", "PERDA_TOTAL", "REVISAO");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioOrdensServicoController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var clientes = jdbc.query("select id,coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente') nome from cliente where empresa_id=:empresa order by nome limit 1000",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var seguradoras = jdbc.query("select id,coalesce(nullif(nome_fantasia,''),razao_social) nome from seguradoras where empresa_id=:empresa and ativo=true order by nome",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var montadoras = jdbc.query("select id,nome from marcas_veiculos where empresa_id=:empresa order by nome",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var modelos = jdbc.query("select id,nome from modelos_veiculos where empresa_id=:empresa order by nome",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var veiculos = jdbc.query("select v.id,concat_ws(' · ',nullif(v.placa,''),nullif(marca.nome,''),nullif(modelo.nome,'')) nome from veiculos v left join marcas_veiculos marca on marca.id=v.marca_id and marca.empresa_id=v.empresa_id left join modelos_veiculos modelo on modelo.id=v.modelo_id and modelo.empresa_id=v.empresa_id where v.empresa_id=:empresa order by v.placa,v.id",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa and coalesce(status,'ATIVO') not in ('INATIVO','DESLIGADO') order by nome_completo",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var etiquetas = jdbc.query("select id,descricao nome from etiquetas_ordem_servico where empresa_id=:empresa order by descricao",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var status = jdbc.query("select id,nome from status_os where empresa_id=:empresa and ativo=true order by ordem_exibicao,id",
                Map.of("empresa", empresaId), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var empresa = empresas.findById(empresaId).orElseThrow();
        String nome = empresa.getNomeFantasia()==null||empresa.getNomeFantasia().isBlank()?empresa.getRazaoSocial():empresa.getNomeFantasia();
        return new Opcoes(empresaId,nome,seguradoras,funcionarios,montadoras,modelos,clientes,veiculos,etiquetas,status);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="AUTORIZACAO") String dataReferencia,@RequestParam(defaultValue="TOTAL_OS") String modelo,
            @RequestParam List<String> situacoes,@RequestParam List<String> tipos,@RequestParam(defaultValue="SITUACAO") String ordem,
            @RequestParam(required=false) List<Long> seguradoraIds,@RequestParam(required=false) List<Long> orcamentistaIds,
            @RequestParam(required=false) List<Long> montadoraIds,@RequestParam(required=false) List<Long> modeloIds,
            @RequestParam(required=false) List<Long> clienteIds,@RequestParam(required=false) List<Long> veiculoIds,
            @RequestParam(required=false) List<Long> etiquetaIds,@RequestParam(required=false) List<Long> statusIds,
            @RequestParam(defaultValue="false") boolean incluirParticulares,@RequestParam(defaultValue="false") boolean incluirSeguradoras,
            @RequestParam(defaultValue="false") boolean somenteCpf,@RequestParam(defaultValue="false") boolean somenteCnpj) {
        return consultarInterno(dataInicio,dataFim,dataReferencia,modelo,situacoes,tipos,ordem,seguradoraIds,orcamentistaIds,montadoraIds,modeloIds,clienteIds,veiculoIds,etiquetaIds,statusIds,incluirParticulares,incluirSeguradoras,somenteCpf,somenteCnpj);
    }

    @GetMapping(value="/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio,@RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="AUTORIZACAO") String dataReferencia,@RequestParam(defaultValue="TOTAL_OS") String modelo,
            @RequestParam List<String> situacoes,@RequestParam List<String> tipos,@RequestParam(defaultValue="SITUACAO") String ordem,
            @RequestParam(required=false) List<Long> seguradoraIds,@RequestParam(required=false) List<Long> orcamentistaIds,
            @RequestParam(required=false) List<Long> montadoraIds,@RequestParam(required=false) List<Long> modeloIds,
            @RequestParam(required=false) List<Long> clienteIds,@RequestParam(required=false) List<Long> veiculoIds,
            @RequestParam(required=false) List<Long> etiquetaIds,@RequestParam(required=false) List<Long> statusIds,
            @RequestParam(defaultValue="false") boolean incluirParticulares,@RequestParam(defaultValue="false") boolean incluirSeguradoras,
            @RequestParam(defaultValue="false") boolean somenteCpf,@RequestParam(defaultValue="false") boolean somenteCnpj) {
        Resultado resultado=consultarInterno(dataInicio,dataFim,dataReferencia,modelo,situacoes,tipos,ordem,seguradoraIds,orcamentistaIds,montadoraIds,modeloIds,clienteIds,veiculoIds,etiquetaIds,statusIds,incluirParticulares,incluirSeguradoras,somenteCpf,somenteCnpj);
        long empresaId=TenantContext.getCurrentTenant();var empresa=empresas.findById(empresaId).orElseThrow();
        Map<String,Object> params=new HashMap<>();params.put("NOME_EMPRESA",empresa.getNomeFantasia()==null?empresa.getRazaoSocial():empresa.getNomeFantasia());
        params.put("TITULO",resultado.titulo());params.put("PERIODO",resultado.periodo());params.put("EMISSAO",LocalDate.now().format(DATA));params.put("HORA",LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm")));
        params.put("TOTAL_OS",resultado.linhas().size());params.put("TOTAL",resultado.linhas().stream().mapToDouble(Linha::valorTotal).sum());
        byte[] bytes=jasper.gerarRelatorioPdf("relatorio_ordens_servico",params,resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=relatorio-ordens-servico.pdf").contentType(MediaType.APPLICATION_PDF).body(bytes);
    }

    private Resultado consultarInterno(LocalDate inicio,LocalDate fim,String referencia,String modelo,List<String> situacoes,List<String> tipos,String ordem,
            List<Long> seguradoras,List<Long> orcamentistas,List<Long> montadoras,List<Long> modelos,List<Long> clientes,List<Long> veiculos,
            List<Long> etiquetas,List<Long> statusIds,boolean particulares,boolean incluirSeguradoras,boolean somenteCpf,boolean somenteCnpj) {
        if(inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1)))throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        String ref=referencia==null?"AUTORIZACAO":referencia.toUpperCase(Locale.ROOT);
        String dataColuna=switch(ref){case "ENTRADA"->"coalesce(os.data_abertura,os.data_cadastro)::date";case "AUTORIZACAO"->"os.data_aprovacao_cliente::date";case "PREVISAO_ENTREGA"->"os.data_promessa::date";case "ENTREGA"->"os.data_entrega::date";case "FECHAMENTO"->throw new IllegalArgumentException("O domínio não armazena uma data de fechamento distinta; selecione Entrada, Autorização, Previsão de entrega ou Entrega.");default->throw new IllegalArgumentException("Data de referência inválida.");};
        if(!"TOTAL_OS".equalsIgnoreCase(modelo))throw new IllegalArgumentException("O modelo selecionado ainda não tem mapeamento funcional validado.");
        if(etiquetas!=null&&!etiquetas.isEmpty())throw new IllegalArgumentException("O banco ainda não possui vínculo entre etiquetas e ordens de serviço.");
        if(somenteCpf&&somenteCnpj)throw new IllegalArgumentException("Escolha CPF ou CNPJ, não ambos.");
        if(situacoes==null||situacoes.isEmpty()||tipos==null||tipos.isEmpty()||!TIPOS.containsAll(tipos))throw new IllegalArgumentException("Selecione situações e tipos de O.S. válidos.");
        String sort="SITUACAO".equalsIgnoreCase(ordem)?"st.ordem_exibicao,os.id":"coalesce(os.data_abertura,os.data_cadastro),os.id";
        long empresa=TenantContext.getCurrentTenant();
        MapSqlParameterSource args=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim).addValue("tipos",tipos);
        StringBuilder where=new StringBuilder(" where os.empresa_id=:empresa and ").append(dataColuna).append(" between :inicio and :fim and os.tipo_os in (:tipos)");
        List<String> expressao=new ArrayList<>();
        for(String situacao:situacoes){switch(situacao.toUpperCase(Locale.ROOT)){case "ABERTOS"->expressao.add("(coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false and coalesce(os.aprovado_cliente,false)=false)");case "AUTORIZADOS"->expressao.add("(coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false and coalesce(os.aprovado_cliente,false)=true)");case "FECHADOS"->expressao.add("coalesce(st.finaliza_os,false)=true");case "CANCELADOS"->expressao.add("coalesce(st.cancela_os,false)=true");default->throw new IllegalArgumentException("Situação inválida.");}}
        where.append(" and (").append(String.join(" or ",expressao)).append(")");
        adicionarFiltro(where,args,"os.status_id","statusIds",statusIds);adicionarFiltro(where,args,"os.cliente_id","clienteIds",clientes);adicionarFiltro(where,args,"os.veiculo_id","veiculoIds",veiculos);
        adicionarFiltro(where,args,"v.marca_id","montadoraIds",montadoras);adicionarFiltro(where,args,"v.modelo_id","modeloIds",modelos);adicionarFiltro(where,args,"orc.responsavel_orcamento_id","orcamentistaIds",orcamentistas);
        if(seguradoras!=null&&!seguradoras.isEmpty()){where.append(" and exists(select 1 from seguradoras_os so where so.empresa_id=os.empresa_id and so.ordem_servico_id=os.id and so.seguradora_id in (:seguradoras))");args.addValue("seguradoras",seguradoras);}
        if(particulares||incluirSeguradoras){where.append(" and (");if(particulares)where.append("not exists(select 1 from seguradoras_os so where so.empresa_id=os.empresa_id and so.ordem_servico_id=os.id)");if(particulares&&incluirSeguradoras)where.append(" or ");if(incluirSeguradoras)where.append("exists(select 1 from seguradoras_os so where so.empresa_id=os.empresa_id and so.ordem_servico_id=os.id)");where.append(")");}
        if(somenteCpf)where.append(" and c.cpf is not null and nullif(c.cpf,'') is not null");if(somenteCnpj)where.append(" and c.cnpj is not null and nullif(c.cnpj,'') is not null");
        String sql="select os.id,os.numero_os,coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'Cliente') cliente,coalesce(v.placa,'') placa,coalesce(m.nome,'') veiculo,os.tipo_os,coalesce(st.nome,'') situacao,coalesce(os.data_abertura,os.data_cadastro)::date data_entrada,os.data_aprovacao_cliente::date data_autorizacao,os.data_promessa::date data_previsao,os.data_entrega::date data_entrega,coalesce(ip.valor_pecas,0) valor_pecas,coalesce(isv.valor_servicos,0) valor_servicos,coalesce(os.custo_total_real,0) custo,coalesce(os.valor_total,0) total,coalesce(seg.nomes,'') seguradora,coalesce(f.nome_completo,'') orcamentista,coalesce(ar.descricao,'') area "+
            "from ordens_servico os left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id "+
            "left join lateral(select sum(i.valor_final) valor_pecas from itens_os_produtos i where i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id) ip on true left join lateral(select sum(i.valor_final) valor_servicos from itens_os_servicos i where i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id) isv on true "+
            "left join lateral(select string_agg(coalesce(s.nome_fantasia,s.razao_social),', ' order by s.id) nomes from seguradoras_os so join seguradoras s on s.id=so.seguradora_id and s.empresa_id=so.empresa_id where so.ordem_servico_id=os.id and so.empresa_id=os.empresa_id) seg on true "+
            "left join lateral(select o.responsavel_orcamento_id from orcamentos o where o.ordem_servico_id=os.id order by o.versao desc,o.id desc limit 1) orc on true left join funcionarios f on f.id=orc.responsavel_orcamento_id and f.empresa_id=os.empresa_id "+
            "left join lateral(select min(s.area_id) area_id from itens_os_servicos i join servicos s on s.id=i.servico_id and s.empresa_id=i.empresa_id where i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id) srv on true left join departamentos_contabio ar on ar.id=srv.area_id and ar.empresa_id=os.empresa_id"+where+" order by "+sort+" limit 5000";
        List<Linha> linhas=jdbc.query(sql,args,(r,n)->new Linha(r.getLong("id"),r.getString("numero_os"),r.getString("cliente"),r.getString("placa"),r.getString("veiculo"),r.getString("tipo_os"),r.getString("situacao"),formatar(r.getDate("data_entrada")),formatar(r.getDate("data_autorizacao")),"—",formatar(r.getDate("data_previsao")),formatar(r.getDate("data_entrega")),r.getBigDecimal("valor_pecas").doubleValue(),r.getBigDecimal("valor_servicos").doubleValue(),r.getBigDecimal("custo").doubleValue(),r.getBigDecimal("total").doubleValue(),r.getString("seguradora"),r.getString("orcamentista"),r.getString("area")));
        return new Resultado("Total de ordens de serviço (analítico)",inicio.format(DATA)+" a "+fim.format(DATA),linhas);
    }

    private String formatar(java.sql.Date data){return data==null?"—":data.toLocalDate().format(DATA);}
    private void adicionarFiltro(StringBuilder where,MapSqlParameterSource args,String coluna,String nome,List<Long> valores){if(valores!=null&&!valores.isEmpty()){where.append(" and ").append(coluna).append(" in (:").append(nome).append(")");args.addValue(nome,valores);}}
    public record Opcao(Long id,String nome){}
    public record Opcoes(Long empresaId,String empresaNome,List<Opcao> seguradoras,List<Opcao> orcamentistas,List<Opcao> montadoras,List<Opcao> modelos,List<Opcao> clientes,List<Opcao> veiculos,List<Opcao> etiquetas,List<Opcao> status){}
    public record Resultado(String titulo,String periodo,List<Linha> linhas){}
    public record Linha(Long id,String numeroOS,String cliente,String placa,String veiculo,String tipo,String situacao,String dataEntrada,String dataAutorizacao,String dataFechamento,String dataPrevisao,String dataEntrega,double valorPecas,double valorServicos,double custo,double valorTotal,String seguradora,String orcamentista,String area){Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("numeroOS",numeroOS);m.put("cliente",cliente);m.put("placa",placa);m.put("veiculo",veiculo);m.put("tipo",tipo);m.put("situacao",situacao);m.put("dataEntrada",dataEntrada);m.put("dataAutorizacao",dataAutorizacao);m.put("dataFechamento",dataFechamento);m.put("dataPrevisao",dataPrevisao);m.put("dataEntrega",dataEntrega);m.put("valorPecas",valorPecas);m.put("valorServicos",valorServicos);m.put("custo",custo);m.put("valorTotal",valorTotal);m.put("seguradora",seguradora);m.put("orcamentista",orcamentista);m.put("area",area);return m;}}
}
