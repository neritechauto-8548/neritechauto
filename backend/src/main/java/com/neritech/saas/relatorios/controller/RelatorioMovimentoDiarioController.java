package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Opções de filtros existentes no cadastro da empresa autenticada. */
@RestController
@RequestMapping("/v1/relatorios/movimento-diario")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioMovimentoDiarioController {
    private final NamedParameterJdbcTemplate jdbc;

    private final com.neritech.saas.empresa.repository.EmpresaRepository empresas;
    private final com.neritech.saas.relatorios.service.JasperRelatorioService jasper;
    public RelatorioMovimentoDiarioController(NamedParameterJdbcTemplate jdbc,
            com.neritech.saas.empresa.repository.EmpresaRepository empresas,
            com.neritech.saas.relatorios.service.JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas=empresas;this.jasper=jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        Map<String, Object> parametros = Map.of("empresa", empresaId);
        List<String> ncms = jdbc.queryForList("select distinct ncm from produtos where empresa_id=:empresa and nullif(trim(ncm),'') is not null order by ncm", parametros, String.class);
        List<Opcao> clientes = jdbc.query("select id, coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente') nome from cliente where empresa_id=:empresa order by nome limit 1000", parametros, (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("nome")));
        List<Opcao> funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa and coalesce(status,'ATIVO') not in ('INATIVO','DESLIGADO') order by nome_completo", parametros, (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("nome")));
        var empresa=empresas.findById(empresaId).orElseThrow();
        String nome=empresa.getNomeFantasia()==null||empresa.getNomeFantasia().isBlank()?empresa.getRazaoSocial():empresa.getNomeFantasia();
        return new Opcoes(empresaId, nome, ncms, clientes, funcionarios);
    }

    @GetMapping
    public Resultado consultar(
            @org.springframework.web.bind.annotation.RequestParam java.time.LocalDate dataInicio,
            @org.springframework.web.bind.annotation.RequestParam java.time.LocalDate dataFim,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="ENTRADA") String referencia,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="AUTORIZADOS") List<String> situacoes,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<Long> clienteIds,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<String> ncms,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="DATA") String agrupamento,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<Long> funcionarioIds,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="true") boolean incluirVendaDireta) {
        if (dataInicio.isAfter(dataFim) || dataFim.isAfter(dataInicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe período válido de até 12 meses.");
        String coluna = switch (referencia) {
            case "ENTRADA" -> "os.data_abertura";
            case "AUTORIZACAO" -> "os.data_aprovacao_cliente";
            default -> throw new IllegalArgumentException("Data sem mapeamento comprovado para Movimento diário.");
        };
        var args = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
                .addValue("empresa", TenantContext.getCurrentTenant()).addValue("inicio", dataInicio).addValue("fim", dataFim);
        String grupo = switch(agrupamento) {
            case "DATA" -> "to_char("+coluna+",'DD/MM/YYYY')";
            case "CLIENTE" -> "coalesce(nullif(c.nome_completo,''),nullif(c.nome_fantasia,''),c.razao_social,'Cliente não identificado')";
            case "VEICULO" -> "coalesce(nullif(v.placa,''),'Veículo não identificado')";
            case "ORCAMENTISTA" -> "coalesce(f.nome_completo,'Orçamentista não informado')";
            default -> throw new IllegalArgumentException("Agrupamento inválido.");
        };
        String chaveGrupo = switch(agrupamento) {
            case "DATA" -> "("+coluna+")::date::text";
            case "CLIENTE" -> "coalesce(os.cliente_id::text,'SEM_CLIENTE')";
            case "VEICULO" -> "coalesce(os.veiculo_id::text,'SEM_VEICULO')";
            case "ORCAMENTISTA" -> "coalesce(coalesce(orc.responsavel_orcamento_id,case when os.tipo_os='VENDA_PRODUTO' then os.consultor_responsavel_id end)::text,'SEM_ORCAMENTISTA')";
            default -> throw new IllegalArgumentException("Agrupamento inválido.");
        };
        String escopo = " from ordens_servico os join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id left join lateral(select o.responsavel_orcamento_id from orcamentos o where o.ordem_servico_id=os.id order by o.versao desc,o.id desc limit 1) orc on true left join funcionarios f on f.id=coalesce(orc.responsavel_orcamento_id,case when os.tipo_os='VENDA_PRODUTO' then os.consultor_responsavel_id end) and f.empresa_id=os.empresa_id ";
        String filtro = " where os.empresa_id=:empresa and os.tipo_os in ('ORCAMENTO','VENDA_PRODUTO') and coalesce(st.cancela_os,false)=false and " + coluna + "::date between :inicio and :fim";
        if(!incluirVendaDireta)filtro+=" and os.tipo_os='ORCAMENTO'";
        if (situacoes.isEmpty()) throw new IllegalArgumentException("Selecione uma situação.");
        var condicoes = new java.util.ArrayList<String>();
        for (String situacao : situacoes) condicoes.add(switch(situacao) {
            case "ABERTOS" -> "(not coalesce(st.finaliza_os,false) and not coalesce(st.cancela_os,false) and not coalesce(os.aprovado_cliente,false))";
            case "AUTORIZADOS" -> "(coalesce(os.aprovado_cliente,false) and not coalesce(st.cancela_os,false))";
            case "FECHADOS" -> "(coalesce(st.finaliza_os,false) and not coalesce(st.cancela_os,false))";
            case "CANCELADOS" -> "coalesce(st.cancela_os,false)";
            default -> throw new IllegalArgumentException("Situação inválida.");
        });
        filtro = filtro.replace(" and coalesce(st.cancela_os,false)=false", "") + " and (" + String.join(" or ",condicoes) + ")";
        if (clienteIds != null && !clienteIds.isEmpty()) { filtro += " and os.cliente_id in (:clientes)"; args.addValue("clientes",clienteIds); }
        if(funcionarioIds!=null&&!funcionarioIds.isEmpty()){filtro+=" and coalesce(orc.responsavel_orcamento_id,case when os.tipo_os='VENDA_PRODUTO' then os.consultor_responsavel_id end) in (:funcionarios)";args.addValue("funcionarios",funcionarioIds);}
        String filtroNcm = "";
        if (ncms != null && !ncms.isEmpty()) { filtroNcm = " and exists(select 1 from produtos cadastro where cadastro.id=p.produto_id and cadastro.empresa_id=p.empresa_id and cadastro.ncm in (:ncms))";args.addValue("ncms",ncms); }
        String produtos = "select "+chaveGrupo+" chave_grupo, "+grupo+" grupo, os.numero_os, " + coluna + "::date data, p.descricao, p.quantidade, coalesce(p.preco_custo,0)*p.quantidade custo, coalesce(p.valor_final,0) venda, case when os.tipo_os='VENDA_PRODUTO' then 'VD' else 'PRODUTO' end tipo, coalesce(cadastro.codigo_interno,'') codigo, coalesce(cadastro.ncm,'') ncm, ''::text area" + escopo + " join itens_os_produtos p on p.ordem_servico_id=os.id and p.empresa_id=os.empresa_id left join produtos cadastro on cadastro.id=p.produto_id and cadastro.empresa_id=p.empresa_id" + filtro + filtroNcm;
        String servicos = "select "+chaveGrupo+" chave_grupo, "+grupo+" grupo, os.numero_os, " + coluna + "::date data, i.descricao, i.quantidade, null::numeric custo, coalesce(i.valor_final,0) venda, 'SERVICO' tipo, coalesce(cadastro.codigo,'') codigo, ''::text ncm, coalesce(area.descricao,'') area" + escopo + " join itens_os_servicos i on i.ordem_servico_id=os.id and i.empresa_id=os.empresa_id left join servicos cadastro on cadastro.id=i.servico_id and cadastro.empresa_id=i.empresa_id left join departamentos_contabio area on area.id=cadastro.area_id and area.empresa_id=cadastro.empresa_id" + filtro + " and os.tipo_os='ORCAMENTO'" + (filtroNcm.isEmpty()?"":" and false");
        List<Linha> linhas = jdbc.query("select * from (" + produtos + " union all " + servicos + ") movimento order by "+(agrupamento.equals("DATA")?"data":"grupo,chave_grupo,data")+",numero_os,descricao", args,
                (rs,n) -> new Linha(rs.getString("numero_os"),rs.getDate("data").toLocalDate(),rs.getString("descricao"),rs.getBigDecimal("quantidade"),rs.getBigDecimal("custo"),rs.getBigDecimal("venda"),rs.getString("tipo"),rs.getString("codigo"),rs.getString("ncm"),rs.getString("area"),rs.getString("grupo"),rs.getString("chave_grupo")));
        return new Resultado(linhas, linhas.stream().map(Linha::venda).reduce(java.math.BigDecimal.ZERO,java.math.BigDecimal::add));
    }

    @GetMapping(value="/pdf", produces="application/pdf")
    public org.springframework.http.ResponseEntity<byte[]> pdf(
            @org.springframework.web.bind.annotation.RequestParam java.time.LocalDate dataInicio,
            @org.springframework.web.bind.annotation.RequestParam java.time.LocalDate dataFim,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="ENTRADA") String referencia,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="AUTORIZADOS") List<String> situacoes,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<Long> clienteIds,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<String> ncms,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="DATA") String agrupamento,
            @org.springframework.web.bind.annotation.RequestParam(required=false) List<Long> funcionarioIds,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="false") boolean sintetico,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="true") boolean incluirVendaDireta) {
        Resultado resultado=consultar(dataInicio,dataFim,referencia,situacoes,clienteIds,ncms,agrupamento,funcionarioIds,incluirVendaDireta);
        var empresa=empresas.findById(TenantContext.getCurrentTenant()).orElseThrow();
        var formato=java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy");
        Map<String,Object> parametros=new java.util.HashMap<>();
        parametros.put("NOME_EMPRESA",empresa.getNomeFantasia()==null?empresa.getRazaoSocial():empresa.getNomeFantasia());
        parametros.put("PERIODO",dataInicio.format(formato)+" a "+dataFim.format(formato));
        parametros.put("TOTAL_VENDA",resultado.totalVenda());parametros.put("SINTETICO",sintetico);
        parametros.put("EMISSAO",java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss")));
        List<Map<String,Object>> dados=resultado.linhas().stream().map(l->{Map<String,Object> m=new java.util.HashMap<>();m.put("numeroOS",l.numeroOS());m.put("data",l.data().format(formato));m.put("descricao",l.descricao());m.put("quantidade",l.quantidade());m.put("custo",l.custo());m.put("venda",l.venda());m.put("tipo",l.tipo());m.put("codigo",l.codigo());m.put("ncm",l.ncm());m.put("area",l.area());m.put("grupo",l.grupo());m.put("chaveGrupo",l.chaveGrupo());m.put("diferenca",l.custo()==null?null:l.venda().subtract(l.custo()));return m;}).toList();
        return org.springframework.http.ResponseEntity.ok().header("Content-Disposition","inline; filename=movimento-diario.pdf")
            .contentType(org.springframework.http.MediaType.APPLICATION_PDF).body(jasper.gerarRelatorioPdf("movimento_diario",parametros,dados));
    }

    public record Linha(String numeroOS, java.time.LocalDate data, String descricao, java.math.BigDecimal quantidade,
                        java.math.BigDecimal custo, java.math.BigDecimal venda, String tipo, String codigo, String ncm, String area, String grupo, String chaveGrupo) {}
    public record Resultado(List<Linha> linhas, java.math.BigDecimal totalVenda) {}

    public record Opcao(Long id, String nome) {}
    public record Opcoes(long empresaId, String empresaNome, List<String> ncms, List<Opcao> clientes, List<Opcao> funcionarios) {}
}
