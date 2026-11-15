package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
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
@RequestMapping("/v1/relatorios/patio")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioPatioController {
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioPatioController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa = TenantContext.getCurrentTenant();
        var clientes = jdbc.query("select id,nome_completo nome from cliente where empresa_id=:empresa order by nome_completo limit 1000",
                Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var veiculos = jdbc.query("select v.id,coalesce(v.placa,'') || case when coalesce(v.placa,'')='' then coalesce(m.nome,'') else ' · ' || coalesce(m.nome,'') end nome from veiculos v left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id where v.empresa_id=:empresa order by v.placa limit 1000",
                Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var situacoes = jdbc.query("select id,nome from patio_situacoes where empresa_id=:empresa and ativo=true order by ordem_exibicao,id",
                Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var status = jdbc.query("select id,nome from status_os where empresa_id=:empresa and ativo=true order by ordem_exibicao,id",
                Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa and coalesce(status,'ATIVO') not in ('INATIVO','DESLIGADO') order by nome_completo",
                Map.of("empresa", empresa), (r,n) -> new Opcao(r.getLong("id"),r.getString("nome")));
        return new Opcoes(empresa, clientes, veiculos, situacoes, status, funcionarios);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="ENTRADA") String dataReferencia,
            @RequestParam(defaultValue="PLACA") String ordenarPor,
            @RequestParam(required=false) List<Long> clienteIds, @RequestParam(required=false) List<Long> veiculoIds,
            @RequestParam(required=false) List<Long> situacaoIds, @RequestParam(required=false) List<Long> statusIds,
            @RequestParam(required=false) List<Long> orcamentistaIds, @RequestParam(required=false) List<Long> funcionarioIds) {
        return consultarInterno(dataInicio,dataFim,dataReferencia,ordenarPor,clienteIds,veiculoIds,situacaoIds,statusIds,orcamentistaIds,funcionarioIds);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue="ENTRADA") String dataReferencia, @RequestParam(defaultValue="PLACA") String ordenarPor,
            @RequestParam(required=false) List<Long> clienteIds, @RequestParam(required=false) List<Long> veiculoIds,
            @RequestParam(required=false) List<Long> situacaoIds, @RequestParam(required=false) List<Long> statusIds,
            @RequestParam(required=false) List<Long> orcamentistaIds, @RequestParam(required=false) List<Long> funcionarioIds) {
        Resultado resultado=consultarInterno(dataInicio,dataFim,dataReferencia,ordenarPor,clienteIds,veiculoIds,situacaoIds,statusIds,orcamentistaIds,funcionarioIds);
        long empresa=TenantContext.getCurrentTenant();var emp=empresas.findById(empresa).orElseThrow();
        Map<String,Object> params=new HashMap<>();params.put("NOME_EMPRESA",emp.getNomeFantasia()!=null?emp.getNomeFantasia():emp.getRazaoSocial());
        params.put("PERIODO",resultado.periodo());params.put("DATA_REFERENCIA",rotuloData(resultado.dataReferencia()));params.put("EMISSAO",LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")));params.put("HORA",java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm:ss")));
        params.put("TOTAL",resultado.linhas().size());
        byte[] bytes=jasper.gerarRelatorioPdf("relatorio_patio",params,resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=relatorio-gestao-patio.pdf").contentType(MediaType.APPLICATION_PDF).body(bytes);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim, String referencia, String ordem,
            List<Long> clientes,List<Long> veiculos,List<Long> situacoes,List<Long> status,List<Long> orcamentistas,List<Long> funcionarios) {
        if(inicio==null||fim==null||inicio.isAfter(fim)||fim.isAfter(inicio.plusMonths(12).minusDays(1)))throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        String ref=referencia==null?"ENTRADA":referencia.toUpperCase(Locale.ROOT);if(!List.of("ENTRADA","ENTREGA").contains(ref))throw new IllegalArgumentException("Data de referência inválida.");
        String ordenar=ordem==null?"PLACA":ordem.toUpperCase(Locale.ROOT);String orderBy=switch(ordenar){case "ENTRADA"->"pa.data_entrada";case "ENTREGA"->"coalesce(pa.saida_real,pa.saida_prevista,os.data_entrega,os.data_promessa)";case "CLIENTE"->"c.nome_completo";default->"v.placa";};
        long empresa=TenantContext.getCurrentTenant();String data=ref.equals("ENTRADA")?"pa.data_entrada":"coalesce(pa.saida_real,pa.saida_prevista,os.data_entrega,os.data_promessa)";
        var args=new MapSqlParameterSource().addValue("empresa",empresa).addValue("inicio",inicio).addValue("fim",fim);
        StringBuilder where=new StringBuilder(" where pa.empresa_id=:empresa and pa.estado='ATIVA' and os.tipo_os not in ('ORCAMENTO','VENDA_PRODUTO') and ").append(data).append("::date between :inicio and :fim");
        adicionarFiltro(where,args,"pa.cliente_id","clienteIds",clientes);adicionarFiltro(where,args,"pa.veiculo_id","veiculoIds",veiculos);
        adicionarFiltro(where,args,"pa.situacao_id","situacaoIds",situacoes);adicionarFiltro(where,args,"coalesce(pa.status_os_id,os.status_id)","statusIds",status);
        adicionarFiltro(where,args,"pa.orcamentista_id","orcamentistaIds",orcamentistas);adicionarFiltro(where,args,"os.mecanico_responsavel_id","funcionarioIds",funcionarios);
        String sql="select os.id,os.numero_os,v.placa,coalesce(m.nome,'') veiculo,c.nome_completo cliente,coalesce(est.nome_completo,'') orcamentista,coalesce(ps.nome,'') situacao,coalesce(st.nome,'') status,coalesce(mec.nome_completo,'') funcionario,coalesce(serv.descricoes,'') servicos,coalesce(prod.descricoes,'') pecas,coalesce(serv.minutos,os.tempo_total_execucao_minutos,0) duracao "+
                "from patio_atividades pa join ordens_servico os on os.id=pa.ordem_servico_id and os.empresa_id=pa.empresa_id left join veiculos v on v.id=pa.veiculo_id and v.empresa_id=pa.empresa_id left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id left join cliente c on c.id=pa.cliente_id and c.empresa_id=pa.empresa_id left join funcionarios est on est.id=pa.orcamentista_id and est.empresa_id=pa.empresa_id left join funcionarios mec on mec.id=os.mecanico_responsavel_id and mec.empresa_id=pa.empresa_id left join patio_situacoes ps on ps.id=pa.situacao_id and ps.empresa_id=pa.empresa_id left join status_os st on st.id=coalesce(pa.status_os_id,os.status_id) and st.empresa_id=pa.empresa_id "+
                "left join lateral(select string_agg(i.descricao,', ' order by i.ordem_execucao) descricoes,sum(coalesce(i.tempo_execucao_real,i.tempo_execucao_previsto,0)) minutos from itens_os_servicos i where i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id) serv on true left join lateral(select string_agg(i.descricao,', ' order by i.id) descricoes from itens_os_produtos i where i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id) prod on true"+where+" order by "+orderBy+",os.id";
        List<Linha> linhas=jdbc.query(sql,args,(r,n)->{int minutos=r.getInt("duracao");return new Linha(r.getLong("id"),r.getString("numero_os"),r.getString("placa"),r.getString("veiculo"),r.getString("cliente"),r.getString("orcamentista"),r.getString("situacao"),r.getString("status"),r.getString("funcionario"),r.getString("servicos"),r.getString("pecas"),String.format("%02d:%02d:%02d",minutos/60,minutos%60,0));});
        return new Resultado(inicio.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))+" a "+fim.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")),ref,linhas);
    }

    private void adicionarFiltro(StringBuilder where,MapSqlParameterSource args,String coluna,String nome,List<Long> valores){if(valores!=null&&!valores.isEmpty()){where.append(" and ").append(coluna).append(" in (:").append(nome).append(")");args.addValue(nome,valores);}}
    private String rotuloData(String ref){return ref.equals("ENTREGA")?"Data de entrega":"Data de entrada";}

    public record Opcao(Long id,String nome){}
    public record Opcoes(Long empresaId,List<Opcao> clientes,List<Opcao> veiculos,List<Opcao> situacoes,List<Opcao> status,List<Opcao> funcionarios){}
    public record Resultado(String periodo,String dataReferencia,List<Linha> linhas){}
    public record Linha(Long id,String numeroOrcamento,String placa,String veiculo,String cliente,String orcamentista,String situacao,String status,String funcionario,String servicos,String pecas,String duracao){Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("numeroOrcamento",numeroOrcamento);m.put("placa",placa);m.put("veiculo",veiculo);m.put("cliente",cliente);m.put("orcamentista",orcamentista);m.put("situacao",situacao);m.put("status",status);m.put("funcionario",funcionario);m.put("servicos",servicos);m.put("pecas",pecas);m.put("duracao",duracao);return m;}}
}
