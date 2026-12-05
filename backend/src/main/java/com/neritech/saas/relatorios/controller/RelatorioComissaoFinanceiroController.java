package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import net.sf.jasperreports.engine.JRParameter;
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
@RequestMapping("/v1/relatorios/comissao-financeiro")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios_comissao')")
public class RelatorioComissaoFinanceiroController {
    private static final int MAX_LINHAS = 20_000;
    private static final List<String> SITUACOES = List.of("ABERTO", "LIQUIDADO");
    private static final DateTimeFormatter DATA_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioComissaoFinanceiroController(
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
        String nome = nomeEmpresa(empresa.getNomeFantasia(), empresa.getRazaoSocial());
        var funcionarios = jdbc.query(
                "select id, nome_completo nome from funcionarios "
                        + "where empresa_id=:empresa and status='ATIVO' order by nome_completo",
                Map.of("empresa", empresaId),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var documentos = jdbc.query(
                "select id, descricao nome from fin_tipos_documento "
                        + "where empresa_id=:empresa and ativo=true order by descricao",
                Map.of("empresa", empresaId),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(empresaId, nome, funcionarios, documentos);
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam(required = false) String dataInicio,
            @RequestParam(required = false) String dataFim,
            @RequestParam(defaultValue = "VENCIMENTO") String dataReferencia,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(required = false) List<String> funcionarioIds,
            @RequestParam(required = false) List<String> tipoDocumentoIds,
            @RequestParam(required = false) String deducaoPercentual) {
        return consultarInterno(
                parseData(dataInicio, "inicial"),
                parseData(dataFim, "final"),
                dataReferencia,
                situacoes,
                parseIds(funcionarioIds, "funcionário"),
                parseIds(tipoDocumentoIds, "tipo de documento"),
                deducaoPercentual);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam(required = false) String dataInicio,
            @RequestParam(required = false) String dataFim,
            @RequestParam(defaultValue = "VENCIMENTO") String dataReferencia,
            @RequestParam(required = false) List<String> situacoes,
            @RequestParam(required = false) List<String> funcionarioIds,
            @RequestParam(required = false) List<String> tipoDocumentoIds,
            @RequestParam(required = false) String deducaoPercentual) {
        Resultado resultado = consultarInterno(
                parseData(dataInicio, "inicial"),
                parseData(dataFim, "final"),
                dataReferencia,
                situacoes,
                parseIds(funcionarioIds, "funcionário"),
                parseIds(tipoDocumentoIds, "tipo de documento"),
                deducaoPercentual);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("PERIODO", resultado.periodo());
        parametros.put("TOTAL", resultado.linhas().size());
        parametros.put(JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
        byte[] bytes = jasper.gerarRelatorioPdf(
                "comissao_financeiro",
                parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=comissao-financeiro.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    private Resultado consultarInterno(
            LocalDate inicio,
            LocalDate fim,
            String referenciaInformada,
            List<String> situacoesInformadas,
            List<Long> funcionarios,
            List<Long> documentos,
            String deducaoPercentual) {
        long empresaId = TenantContext.getCurrentTenant();
        if (inicio == null || fim == null || inicio.isAfter(fim)
                || fim.isAfter(inicio.plusMonths(12).minusDays(1))) {
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        }

        String referencia = referenciaInformada == null
                ? ""
                : referenciaInformada.toUpperCase(Locale.ROOT);
        String dataColuna = switch (referencia) {
            case "EMISSAO" -> "cr.data_emissao";
            case "VENCIMENTO" -> "cr.data_vencimento";
            case "RECEBIMENTO" -> throw new IllegalArgumentException(
                    "A data de recebimento exige associar cada comissão a um pagamento específico; essa regra ainda não está definida.");
            default -> throw new IllegalArgumentException("Data de referência inválida.");
        };

        List<String> situacoes = normalizar(situacoesInformadas);
        if (situacoes.isEmpty() || !SITUACOES.containsAll(situacoes)) {
            throw new IllegalArgumentException("Selecione ao menos uma situação válida.");
        }
        validarIds(funcionarios, "funcionário");
        validarIds(documentos, "tipo de documento");
        if (deducaoPercentual != null && !deducaoPercentual.isBlank()) {
            throw new IllegalArgumentException(
                    "O percentual de dedução não possui campo persistido nem regra de cálculo confirmada.");
        }

        String statusSql = filtroSituacoes(situacoes);
        MapSqlParameterSource parametros = new MapSqlParameterSource()
                .addValue("empresa", empresaId)
                .addValue("inicio", inicio)
                .addValue("fim", fim);
        StringBuilder where = new StringBuilder(" where cf.empresa_id=:empresa and ")
                .append(dataColuna).append(" between :inicio and :fim and ")
                .append(statusSql);
        if (funcionarios != null && !funcionarios.isEmpty()) {
            where.append(" and cf.funcionario_id in (:funcionarios)");
            parametros.addValue("funcionarios", funcionarios);
        }
        if (documentos != null && !documentos.isEmpty()) {
            where.append(" and exists (select 1 from fin_contas_receber tipo_doc ")
                    .append("where tipo_doc.fatura_id=cf.fatura_id and tipo_doc.empresa_id=cf.empresa_id ")
                    .append("and tipo_doc.tipo_documento_id in (:documentos))");
            parametros.addValue("documentos", documentos);
        }

        validarDatasAmbiguas(referencia, inicio, fim, empresaId, situacoes, funcionarios);

        String sql = "select cf.id, cf.funcionario_id, "
                + "coalesce(f.nome_completo, cf.nome_funcionario, '') funcionario, "
                + "coalesce(os.numero_os, '') numero_os, coalesce(cr.documentos, '') documentos, "
                + dataColuna + " data_referencia, coalesce(cf.tipo_comissao, '') tipo_comissao, "
                + "cf.base_calculo, cf.percentual_comissao, cf.valor_comissao, "
                + "coalesce(cf.desconto_aplicado, 0) desconto, cf.paga "
                + "from fin_comissoes_funcionarios cf "
                + "left join fin_faturas fatura on fatura.id=cf.fatura_id and fatura.empresa_id=cf.empresa_id "
                + "left join funcionarios f on f.id=cf.funcionario_id and f.empresa_id=cf.empresa_id "
                + "left join ordens_servico os on os.id=coalesce(cf.ordem_servico_id,fatura.ordem_servico_id) "
                + "and os.empresa_id=cf.empresa_id "
                + "left join lateral (select min(x.data_emissao) data_emissao, "
                + "min(x.data_vencimento) data_vencimento, "
                + "string_agg(distinct td.descricao, ', ' order by td.descricao) documentos "
                + "from fin_contas_receber x left join fin_tipos_documento td "
                + "on td.id=x.tipo_documento_id and td.empresa_id=x.empresa_id "
                + "where x.fatura_id=cf.fatura_id and x.empresa_id=cf.empresa_id) cr on true"
                + where + " order by " + dataColuna + ", f.nome_completo, cf.id limit " + (MAX_LINHAS + 1);

        List<Linha> linhas = jdbc.query(sql, parametros, (r, n) -> {
            java.sql.Date data = r.getDate("data_referencia");
            boolean paga = Boolean.TRUE.equals(r.getObject("paga", Boolean.class));
            return new Linha(
                    r.getLong("id"),
                    r.getString("funcionario"),
                    r.getString("numero_os"),
                    r.getString("documentos"),
                    data == null ? "" : data.toLocalDate().format(DATA_BR),
                    r.getString("tipo_comissao"),
                    r.getBigDecimal("base_calculo"),
                    r.getBigDecimal("percentual_comissao"),
                    r.getBigDecimal("valor_comissao"),
                    r.getBigDecimal("desconto"),
                    paga ? "LIQUIDADO" : "EM ABERTO");
        });
        if (linhas.size() > MAX_LINHAS) {
            throw new IllegalArgumentException(
                    "A consulta excede 20.000 itens. Reduza o período ou refine os filtros para evitar exportação incompleta.");
        }

        var empresa = empresas.findById(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Empresa da sessão não encontrada."));
        return new Resultado(
                nomeEmpresa(empresa.getNomeFantasia(), empresa.getRazaoSocial()),
                inicio.format(DATA_BR) + " a " + fim.format(DATA_BR),
                linhas);
    }

    private void validarDatasAmbiguas(
            String referencia,
            LocalDate inicio,
            LocalDate fim,
            long empresaId,
            List<String> situacoes,
            List<Long> funcionarios) {
        String coluna = referencia.equals("EMISSAO") ? "x.data_emissao" : "x.data_vencimento";
        String situacoesSql = filtroSituacoes(situacoes);
        MapSqlParameterSource parametros = new MapSqlParameterSource()
                .addValue("empresa", empresaId)
                .addValue("inicio", inicio)
                .addValue("fim", fim);
        StringBuilder filtro = new StringBuilder(" where cf.empresa_id=:empresa and ")
                .append(situacoesSql);
        if (funcionarios != null && !funcionarios.isEmpty()) {
            filtro.append(" and cf.funcionario_id in (:funcionarios)");
            parametros.addValue("funcionarios", funcionarios);
        }
        String sql = "select count(*) from (select cf.id from fin_comissoes_funcionarios cf "
                + "join fin_contas_receber x on x.fatura_id=cf.fatura_id and x.empresa_id=cf.empresa_id"
                + filtro + " group by cf.id having count(distinct " + coluna + ")>1 "
                + "and min(" + coluna + ")<=:fim and max(" + coluna + ")>=:inicio) ambiguas";
        Integer quantidade = jdbc.queryForObject(sql, parametros, Integer.class);
        if (quantidade != null && quantidade > 0) {
            throw new IllegalArgumentException(
                    "A comissão está ligada a títulos com datas diferentes; a regra para associar a comissão a cada título ainda não foi definida.");
        }
    }

    private String filtroSituacoes(List<String> situacoes) {
        List<String> condicoes = situacoes.stream()
                .map(situacao -> situacao.equals("LIQUIDADO")
                        ? "cf.paga is true"
                        : "coalesce(cf.paga, false) is false")
                .distinct()
                .toList();
        return "(" + String.join(" or ", condicoes) + ")";
    }

    private void validarIds(List<Long> ids, String rotulo) {
        if (ids != null && ids.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new IllegalArgumentException("Selecione um " + rotulo + " válido.");
        }
    }

    private LocalDate parseData(String valor, String rotulo) {
        if (valor == null || valor.isBlank()) {
            throw new IllegalArgumentException("Informe a data " + rotulo + " no formato AAAA-MM-DD.");
        }
        try {
            return LocalDate.parse(valor);
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("A data " + rotulo + " é inválida; use o formato AAAA-MM-DD.");
        }
    }

    private List<Long> parseIds(List<String> valores, String rotulo) {
        if (valores == null) return null;
        return valores.stream().map(valor -> {
            try {
                return Long.valueOf(valor);
            } catch (NumberFormatException | NullPointerException ex) {
                throw new IllegalArgumentException("Selecione um " + rotulo + " válido.");
            }
        }).toList();
    }

    private List<String> normalizar(List<String> valores) {
        if (valores == null) return List.of();
        return valores.stream()
                .filter(valor -> valor != null && !valor.isBlank())
                .map(valor -> valor.toUpperCase(Locale.ROOT))
                .distinct()
                .toList();
    }

    private String nomeEmpresa(String fantasia, String razao) {
        return fantasia == null || fantasia.isBlank() ? razao : fantasia;
    }

    public record Opcao(Long id, String nome) {}
    public record Opcoes(long empresaId, String empresaNome, List<Opcao> funcionarios, List<Opcao> tiposDocumento) {}
    public record Resultado(String empresa, String periodo, List<Linha> linhas) {}
    public record Linha(
            Long id,
            String funcionario,
            String numeroOS,
            String documentos,
            String dataReferencia,
            String tipoComissao,
            BigDecimal baseCalculo,
            BigDecimal percentual,
            BigDecimal comissao,
            BigDecimal desconto,
            String situacao) {
        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("funcionario", funcionario);
            mapa.put("numeroOS", numeroOS);
            mapa.put("documentos", documentos);
            mapa.put("dataReferencia", dataReferencia);
            mapa.put("tipoComissao", tipoComissao);
            mapa.put("baseCalculo", baseCalculo);
            mapa.put("percentual", percentual);
            mapa.put("comissao", comissao);
            mapa.put("desconto", desconto);
            mapa.put("situacao", situacao);
            return mapa;
        }
    }
}
