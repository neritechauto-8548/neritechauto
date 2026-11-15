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
@RequestMapping("/v1/relatorios/comissao-funcionario")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios_comissao')")
public class RelatorioComissaoFuncionarioController {
    private static final DateTimeFormatter FORMATO_DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioComissaoFuncionarioController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa order by nome_completo",
                Map.of("empresa", empresaId), (rs, row) -> new Opcao(rs.getLong("id"), rs.getString("nome")));
        return new Opcoes(empresaId, nomeEmpresa(empresaId), funcionarios);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(required = false) List<Long> funcionarioIds, @RequestParam(required = false) String numeroOS,
            @RequestParam(required = false) String placa, @RequestParam(required = false) String cliente) {
        return consultarInterno(dataInicio, dataFim, funcionarioIds, numeroOS, placa, cliente);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(required = false) List<Long> funcionarioIds, @RequestParam(required = false) String numeroOS,
            @RequestParam(required = false) String placa, @RequestParam(required = false) String cliente,
            @RequestParam(defaultValue = "false") boolean agruparPorFuncionario,
            @RequestParam(defaultValue = "true") boolean exibirEmpresa) {
        Resultado resultado = consultarInterno(dataInicio, dataFim, funcionarioIds, numeroOS, placa, cliente);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa()); parametros.put("PERIODO", resultado.periodo());
        parametros.put("TOTAL", resultado.linhas().size()); parametros.put("TOTAL_COMISSAO", resultado.totalComissao());
        parametros.put("AGRUPAR_FUNCIONARIO", agruparPorFuncionario); parametros.put("EXIBIR_EMPRESA", exibirEmpresa);
        byte[] arquivo = jasper.gerarRelatorioPdf("comissao_funcionario", parametros, resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=comissao-funcionario.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim, List<Long> funcionarios, String numeroOS, String placa, String cliente) {
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        long empresaId = TenantContext.getCurrentTenant();
        var parametros = new MapSqlParameterSource().addValue("empresa", empresaId).addValue("inicio", inicio).addValue("fim", fim);
        StringBuilder where = new StringBuilder(" where cf.empresa_id=:empresa and cf.paga=true and cf.data_pagamento between :inicio and :fim");
        if (funcionarios != null && !funcionarios.isEmpty()) { where.append(" and cf.funcionario_id in (:funcionarios)"); parametros.addValue("funcionarios", funcionarios); }
        if (numeroOS != null && !numeroOS.isBlank()) { where.append(" and lower(coalesce(os.numero_os,'')) like :numeroOS"); parametros.addValue("numeroOS", "%" + numeroOS.trim().toLowerCase() + "%"); }
        if (placa != null && !placa.isBlank()) { where.append(" and lower(coalesce(v.placa,'')) like :placa"); parametros.addValue("placa", "%" + placa.trim().toLowerCase() + "%"); }
        if (cliente != null && !cliente.isBlank()) { where.append(" and lower(coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'')) like :cliente"); parametros.addValue("cliente", "%" + cliente.trim().toLowerCase() + "%"); }
        String sql = "select cf.id,coalesce(f.nome_completo,'') funcionario,coalesce(os.numero_os,'') numero_os,coalesce(v.placa,'') placa," +
                "coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'') cliente,cf.data_pagamento,cf.tipo_comissao,cf.base_calculo," +
                "cf.percentual_comissao,cf.valor_comissao,coalesce(cf.desconto_aplicado,0) desconto,coalesce(cf.valor_pago,cf.valor_comissao) valor_pago " +
                "from fin_comissoes_funcionarios cf left join funcionarios f on f.id=cf.funcionario_id and f.empresa_id=cf.empresa_id " +
                "left join ordens_servico os on os.id=cf.ordem_servico_id and os.empresa_id=cf.empresa_id " +
                "left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id " +
                "left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id" + where +
                " order by f.nome_completo,cf.data_pagamento,cf.id limit 20000";
        List<Linha> linhas = jdbc.query(sql, parametros, (rs, row) -> new Linha(rs.getLong("id"), rs.getString("funcionario"),
                rs.getString("numero_os"), rs.getString("placa"), rs.getString("cliente"), rs.getDate("data_pagamento").toLocalDate().format(FORMATO_DATA),
                rs.getString("tipo_comissao"), rs.getBigDecimal("base_calculo"), rs.getBigDecimal("percentual_comissao"),
                rs.getBigDecimal("valor_comissao"), rs.getBigDecimal("desconto"), rs.getBigDecimal("valor_pago")));
        BigDecimal total = linhas.stream().map(Linha::valorPago).filter(java.util.Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Resultado(nomeEmpresa(empresaId), inicio.format(FORMATO_DATA) + " a " + fim.format(FORMATO_DATA), linhas, total);
    }

    private String nomeEmpresa(long id) {
        var empresa = empresas.findById(id).orElseThrow();
        return empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank() ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
    }
    public record Opcao(Long id, String nome) {}
    public record Opcoes(Long empresaId, String empresaNome, List<Opcao> funcionarios) {}
    public record Resultado(String empresa, String periodo, List<Linha> linhas, BigDecimal totalComissao) {}
    public record Linha(Long id, String funcionario, String numeroOS, String placa, String cliente, String dataPagamento, String tipoComissao,
            BigDecimal baseCalculo, BigDecimal percentual, BigDecimal comissao, BigDecimal desconto, BigDecimal valorPago) {
        Map<String, Object> paraMapa() {
            Map<String, Object> m = new HashMap<>(); m.put("id", id); m.put("funcionario", funcionario); m.put("numeroOS", numeroOS);
            m.put("placa", placa); m.put("cliente", cliente); m.put("dataPagamento", dataPagamento); m.put("tipoComissao", tipoComissao);
            m.put("baseCalculo", baseCalculo); m.put("percentual", percentual); m.put("comissao", comissao); m.put("desconto", desconto); m.put("valorPago", valorPago); return m;
        }
    }
}
