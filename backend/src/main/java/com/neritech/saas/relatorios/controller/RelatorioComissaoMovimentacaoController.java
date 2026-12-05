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
import java.util.LinkedHashMap;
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

@RestController
@RequestMapping("/v1/relatorios/comissao-movimentacao")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios_comissao')")
public class RelatorioComissaoMovimentacaoController {
    private static final int MAX_LINHAS = 20_000;
    private static final List<String> ESTADOS = List.of("ABERTOS", "AUTORIZADOS", "FECHADOS");
    private static final List<String> TIPOS = List.of("ORCAMENTO", "GARANTIA", "REPARO", "CORTESIA", "PERDA_TOTAL", "REVISAO");
    private static final DateTimeFormatter DATA_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioComissaoMovimentacaoController(
            NamedParameterJdbcTemplate jdbc,
            EmpresaRepository empresas,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        String nome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial()
                : empresa.getNomeFantasia();
        var funcionarios = jdbc.query(
                "select id, nome_completo nome from funcionarios where empresa_id=:empresa and status='ATIVO' order by nome_completo",
                Map.of("empresa", empresaId),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(empresaId, nome, funcionarios);
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam LocalDate dataInicio,
            @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "FECHAMENTO") String dataReferencia,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(defaultValue = "FUNCIONARIO_POR_ITEM") String modelo,
            @RequestParam(required = false) List<String> itens,
            @RequestParam(required = false) List<String> tipos,
            @RequestParam(defaultValue = "false") boolean detalharItens,
            @RequestParam(defaultValue = "false") boolean somenteParticular,
            @RequestParam(required = false) List<Long> funcionarioIds) {
        return consultarInterno(dataInicio, dataFim, dataReferencia, situacoes, modelo, itens,
                tipos, detalharItens, somenteParticular, funcionarioIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam LocalDate dataInicio,
            @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "FECHAMENTO") String dataReferencia,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(defaultValue = "FUNCIONARIO_POR_ITEM") String modelo,
            @RequestParam(required = false) List<String> itens,
            @RequestParam(required = false) List<String> tipos,
            @RequestParam(defaultValue = "false") boolean detalharItens,
            @RequestParam(defaultValue = "false") boolean somenteParticular,
            @RequestParam(required = false) List<Long> funcionarioIds) {
        Resultado resultado = consultarInterno(dataInicio, dataFim, dataReferencia, situacoes, modelo,
                itens, tipos, detalharItens, somenteParticular, funcionarioIds);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("PERIODO", resultado.periodo());
        parametros.put("TOTAL", resultado.linhas().size());
        parametros.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        byte[] bytes = jasper.gerarRelatorioPdf(
                "comissao_movimentacao",
                parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=comissao-movimentacao.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    private Resultado consultarInterno(
            LocalDate inicio,
            LocalDate fim,
            String referenciaInformada,
            List<String> situacoesInformadas,
            String modelo,
            List<String> itensInformados,
            List<String> tiposInformados,
            boolean detalhar,
            boolean somenteParticular,
            List<Long> funcionarios) {
        long empresaId = TenantContext.getCurrentTenant();
        if (inicio == null || fim == null || inicio.isAfter(fim)
                || fim.isAfter(inicio.plusMonths(12).minusDays(1))) {
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        }

        String referencia = referenciaInformada == null ? "" : referenciaInformada.toUpperCase(Locale.ROOT);
        String dataColuna = switch (referencia) {
            case "ENTRADA" -> "os.data_cadastro";
            case "AUTORIZACAO" -> "os.data_aprovacao_cliente";
            case "FECHAMENTO" -> "os.data_fim_execucao";
            default -> throw new IllegalArgumentException("Data de referência inválida.");
        };

        List<String> estados = normalizar(situacoesInformadas);
        if (estados.isEmpty() || !ESTADOS.containsAll(estados)) {
            throw new IllegalArgumentException("Selecione ao menos uma situação válida.");
        }
        if (!"FUNCIONARIO_POR_ITEM".equalsIgnoreCase(modelo)) {
            throw new IllegalArgumentException("O cálculo de vendedor/orçamentista e peça pintada não possui regra confirmada para este relatório.");
        }
        List<String> itens = normalizar(itensInformados);
        if (itens.isEmpty()) itens = List.of("SERVICOS");
        if (!itens.equals(List.of("SERVICOS"))) {
            throw new IllegalArgumentException("Somente a comissão persistida em itens de serviços pode ser apurada; os demais itens exigem regra de negócio confirmada.");
        }
        if (somenteParticular) {
            throw new IllegalArgumentException("A classificação de O.S. particulares não possui indicador persistido confirmado.");
        }
        List<String> tiposOs = normalizar(tiposInformados);
        if (tiposOs.isEmpty()) tiposOs = TIPOS;
        if (!TIPOS.containsAll(tiposOs)) {
            throw new IllegalArgumentException("Tipo de ordem inválido.");
        }

        StringBuilder estadoSql = new StringBuilder("(");
        for (String estado : estados) {
            if (estadoSql.length() > 1) estadoSql.append(" or ");
            switch (estado) {
                case "ABERTOS" -> estadoSql.append("(coalesce(os.aprovado_cliente,false)=false and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)");
                case "AUTORIZADOS" -> estadoSql.append("(coalesce(os.aprovado_cliente,false)=true and coalesce(st.cancela_os,false)=false)");
                case "FECHADOS" -> estadoSql.append("(coalesce(st.finaliza_os,false)=true and coalesce(st.cancela_os,false)=false)");
                default -> throw new IllegalArgumentException("Situação inválida.");
            }
        }
        estadoSql.append(')');

        MapSqlParameterSource parametros = new MapSqlParameterSource()
                .addValue("empresa", empresaId)
                .addValue("inicio", inicio)
                .addValue("fim", fim)
                .addValue("tiposOS", tiposOs);
        StringBuilder where = new StringBuilder(" where os.empresa_id=:empresa and ")
                .append(dataColuna).append("::date between :inicio and :fim")
                .append(" and os.tipo_os in (:tiposOS) and ").append(estadoSql)
                .append(" and i.comissao_valor is not null");
        if (funcionarios != null && !funcionarios.isEmpty()) {
            where.append(" and i.mecanico_executor_id in (:funcionarios)");
            parametros.addValue("funcionarios", funcionarios);
        }

        String sql = "select os.id os_id, os.numero_os, os.tipo_os, "
                + "coalesce(cli.nome_fantasia,cli.razao_social,cli.nome_completo,'') cliente, "
                + "coalesce(v.placa,'') placa, i.mecanico_executor_id funcionario_id, "
                + "coalesce(f.nome_completo,'') funcionario, coalesce(st.nome,'') situacao, "
                + dataColuna + "::date data_referencia, i.descricao, i.quantidade, i.valor_final, "
                + "i.comissao_percentual, i.comissao_valor from itens_os_servicos i "
                + "join ordens_servico os on os.id=i.ordem_servico_id "
                + "left join cliente cli on cli.id=os.cliente_id and cli.empresa_id=os.empresa_id "
                + "left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id "
                + "left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id "
                + "left join funcionarios f on f.id=i.mecanico_executor_id and f.empresa_id=os.empresa_id"
                + where + " order by funcionario, " + dataColuna + ", os.numero_os, i.ordem_execucao limit " + (MAX_LINHAS + 1);

        List<Linha> linhas = jdbc.query(sql, parametros, (r, n) -> new Linha(
                r.getLong("os_id"), r.getString("numero_os"), r.getString("tipo_os"),
                r.getString("cliente"), r.getString("placa"),
                r.getObject("funcionario_id", Long.class), r.getString("funcionario"),
                r.getString("situacao"),
                r.getDate("data_referencia") == null ? "" : r.getDate("data_referencia").toLocalDate().format(DATA_BR),
                r.getString("descricao"), r.getBigDecimal("quantidade"), r.getBigDecimal("valor_final"),
                r.getBigDecimal("comissao_percentual"), r.getBigDecimal("comissao_valor")));
        if (linhas.size() > MAX_LINHAS) {
            throw new IllegalArgumentException("A consulta excede 20.000 itens. Reduza o período ou refine os filtros para evitar exportação incompleta.");
        }
        if (!detalhar) linhas = agrupar(linhas);

        var empresa = empresas.findById(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        String nome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial()
                : empresa.getNomeFantasia();
        return new Resultado(nome, inicio.format(DATA_BR) + " a " + fim.format(DATA_BR), linhas);
    }

    private List<Linha> agrupar(List<Linha> itens) {
        Map<ChaveAgrupamento, List<Linha>> grupos = new LinkedHashMap<>();
        for (Linha linha : itens) {
            var chave = new ChaveAgrupamento(linha.ordemId(), linha.funcionarioId());
            grupos.computeIfAbsent(chave, ignorada -> new ArrayList<>()).add(linha);
        }
        List<Linha> agrupadas = new ArrayList<>();
        for (List<Linha> grupo : grupos.values()) {
            Linha primeira = grupo.getFirst();
            BigDecimal quantidade = somar(grupo, Linha::quantidade);
            BigDecimal base = somar(grupo, Linha::valorBase);
            BigDecimal comissao = somar(grupo, Linha::comissao);
            BigDecimal percentual = base.signum() == 0
                    ? BigDecimal.ZERO
                    : comissao.multiply(BigDecimal.valueOf(100)).divide(base, 2, RoundingMode.HALF_UP);
            agrupadas.add(new Linha(primeira.ordemId(), primeira.numeroOS(), primeira.tipoOS(),
                    primeira.cliente(), primeira.placa(), primeira.funcionarioId(), primeira.funcionario(),
                    primeira.situacao(), primeira.dataReferencia(), "Serviços (" + grupo.size() + " itens)",
                    quantidade, base, percentual, comissao));
        }
        return agrupadas;
    }

    private BigDecimal somar(List<Linha> linhas, java.util.function.Function<Linha, BigDecimal> campo) {
        return linhas.stream().map(campo).filter(valor -> valor != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private List<String> normalizar(List<String> valores) {
        if (valores == null) return List.of();
        return valores.stream().filter(valor -> valor != null && !valor.isBlank())
                .map(valor -> valor.toUpperCase(Locale.ROOT)).distinct().toList();
    }

    public record Opcao(Long id, String nome) {}
    public record Opcoes(Long empresaId, String empresaNome, List<Opcao> funcionarios) {}
    public record Resultado(String empresa, String periodo, List<Linha> linhas) {}
    public record Linha(
            Long ordemId,
            String numeroOS,
            String tipoOS,
            String cliente,
            String placa,
            Long funcionarioId,
            String funcionario,
            String situacao,
            String dataReferencia,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorBase,
            BigDecimal percentual,
            BigDecimal comissao) {
        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("numeroOS", numeroOS);
            mapa.put("tipoOS", tipoOS);
            mapa.put("cliente", cliente);
            mapa.put("placa", placa);
            mapa.put("funcionario", funcionario);
            mapa.put("situacao", situacao);
            mapa.put("dataReferencia", dataReferencia);
            mapa.put("descricao", descricao);
            mapa.put("quantidade", quantidade);
            mapa.put("valorBase", valorBase);
            mapa.put("percentual", percentual);
            mapa.put("comissao", comissao);
            return mapa;
        }
    }

    private record ChaveAgrupamento(Long ordemId, Long funcionarioId) {}
}
