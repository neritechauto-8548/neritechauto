package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import net.sf.jasperreports.engine.JRParameter;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/v1/relatorios/compras-devolvidas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios') or hasAuthority('perm_relatorio_visualizar_relatorios_compras')")
public class RelatorioComprasDevolvidasController {
    private static final DateTimeFormatter DATA_PDF = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioComprasDevolvidasController(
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
        return new Opcoes(empresaId, nomeEmpresa(empresaId));
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "LANCAMENTO") String dataReferencia,
            @RequestParam List<String> situacoes,
            @RequestParam(defaultValue = "false") boolean detalharItens,
            @RequestParam(defaultValue = "false") boolean detalharCreditoUtilizado,
            @RequestParam(defaultValue = "false") boolean detalharCreditoDisponivel,
            @RequestParam(required = false) List<Long> empresaIds) {
        return consultarInterno(
                dataInicio, dataFim, dataReferencia, situacoes, detalharItens,
                detalharCreditoUtilizado, detalharCreditoDisponivel, empresaIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "LANCAMENTO") String dataReferencia,
            @RequestParam List<String> situacoes,
            @RequestParam(defaultValue = "false") boolean detalharItens,
            @RequestParam(defaultValue = "false") boolean detalharCreditoUtilizado,
            @RequestParam(defaultValue = "false") boolean detalharCreditoDisponivel,
            @RequestParam(required = false) List<Long> empresaIds) {
        Resultado resultado = consultarInterno(
                dataInicio, dataFim, dataReferencia, situacoes, detalharItens,
                detalharCreditoUtilizado, detalharCreditoDisponivel, empresaIds);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("TOTAL", resultado.linhas().size());
        parametros.put("PERIODO", DATA_PDF.format(dataInicio) + " a " + DATA_PDF.format(dataFim));
        parametros.put(JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
        byte[] arquivo = jasper.gerarRelatorioPdf(
                "compras_devolvidas_relatorio",
                parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=compras-devolvidas.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(arquivo);
    }

    private Resultado consultarInterno(
            LocalDate inicio,
            LocalDate fim,
            String referencia,
            List<String> situacoes,
            boolean detalharItens,
            boolean detalharUtilizado,
            boolean detalharDisponivel,
            List<Long> empresaIds) {
        long empresaId = TenantContext.getCurrentTenant();
        validarEscopo(inicio, fim, referencia, situacoes, detalharUtilizado, detalharDisponivel, empresaIds, empresaId);

        Set<String> estados = situacoes.stream()
                .map(estado -> estado.trim().toUpperCase(Locale.ROOT))
                .collect(java.util.stream.Collectors.toSet());
        MapSqlParameterSource parametros = new MapSqlParameterSource()
                .addValue("empresa", empresaId)
                .addValue("inicio", inicio)
                .addValue("fim", fim)
                .addValue("creditado", estados.contains("CREDITADO"))
                .addValue("detalharItens", detalharItens);

        String sql = """
                with devolucoes as (
                    select d.empresa_id, d.id, d.fornecedor_id, d.pedido_id, d.produto_id,
                           d.chave_nfe, d.quantidade, d.valor,
                           d.data_cadastro::date as data_lancamento,
                           coalesce(f.nome_fantasia, f.razao_social, 'Fornecedor') as fornecedor,
                           coalesce(p.numero_pedido::text, '') as compra,
                           coalesce(pr.nome, '') as produto
                    from itens_devolvidos_fornecedor d
                    join pedidos_fornecedor p
                      on p.id = d.pedido_id
                     and p.empresa_id = d.empresa_id
                     and p.fornecedor_id = d.fornecedor_id
                    join fornecedores f
                      on f.id = d.fornecedor_id
                     and f.empresa_id = d.empresa_id
                    join produtos pr
                      on pr.id = d.produto_id
                     and pr.empresa_id = d.empresa_id
                    where d.empresa_id = :empresa
                      and d.data_cadastro >= cast(:inicio as date)
                      and d.data_cadastro < cast(:fim as date) + interval '1 day'
                ), creditos as (
                    select c.empresa_id, c.fornecedor_id, c.pedido_id, sum(c.valor) as valor_creditado
                    from creditos_fornecedor c
                    where c.empresa_id = :empresa
                      and c.pedido_id is not null
                    group by c.empresa_id, c.fornecedor_id, c.pedido_id
                ), detalhadas as (
                    select d.*,
                           coalesce(c.valor_creditado, 0) as credito_do_pedido,
                           row_number() over (
                               partition by d.empresa_id, d.fornecedor_id, d.pedido_id
                               order by d.data_lancamento desc, d.id
                           ) as ordem_credito
                    from devolucoes d
                    left join creditos c
                      on c.empresa_id = d.empresa_id
                     and c.fornecedor_id = d.fornecedor_id
                     and c.pedido_id = d.pedido_id
                )
                select id, fornecedor_id, pedido_id, produto_id, chave_nfe, quantidade, valor,
                       data_lancamento, fornecedor, compra, produto,
                       case when :detalharItens and ordem_credito > 1 then 0
                            else credito_do_pedido end as valor_creditado
                from detalhadas
                where (:creditado = false or credito_do_pedido > 0)
                order by data_lancamento desc, fornecedor, compra, id
                """;

        List<Linha> linhas = jdbc.query(sql, parametros, (rs, row) -> new Linha(
                rs.getLong("id"),
                rs.getString("fornecedor"),
                rs.getString("compra"),
                rs.getString("produto"),
                rs.getString("chave_nfe"),
                rs.getBigDecimal("quantidade"),
                rs.getBigDecimal("valor"),
                rs.getBigDecimal("valor_creditado"),
                rs.getDate("data_lancamento").toLocalDate()));

        if (!detalharItens) {
            Map<String, Linha> agrupadas = new LinkedHashMap<>();
            for (Linha linha : linhas) {
                String chave = linha.fornecedor() + "|" + linha.compra();
                Linha anterior = agrupadas.get(chave);
                if (anterior == null) {
                    agrupadas.put(chave, linha.comResumo(
                            linha.quantidade(), linha.valorDevolvido(), linha.valorCreditado(), 1));
                } else {
                    agrupadas.put(chave, anterior.comResumo(
                            anterior.quantidade().add(linha.quantidade()),
                            anterior.valorDevolvido().add(linha.valorDevolvido()),
                            anterior.valorCreditado(),
                            anterior.quantidadeItens() + 1));
                }
            }
            linhas = new ArrayList<>(agrupadas.values());
        }

        return new Resultado(nomeEmpresa(empresaId), linhas);
    }

    private void validarEscopo(
            LocalDate inicio,
            LocalDate fim,
            String referencia,
            List<String> situacoes,
            boolean detalharUtilizado,
            boolean detalharDisponivel,
            List<Long> empresaIds,
            long empresaId) {
        if (inicio == null || fim == null || fim.isBefore(inicio)) {
            throw new IllegalArgumentException("Informe um período válido.");
        }
        if (empresaIds != null && !empresaIds.isEmpty()) {
            List<Long> ids = empresaIds.stream().filter(Objects::nonNull).distinct().toList();
            if (ids.size() != 1 || ids.getFirst() != empresaId) {
                throw new IllegalArgumentException(
                        "A consulta está limitada à empresa autenticada; seleção multiempresa depende de autorização explícita.");
            }
        }
        if (!"LANCAMENTO".equalsIgnoreCase(Objects.toString(referencia, "").trim())) {
            throw new IllegalArgumentException(
                    "O cadastro de devoluções não contém uma data de emissão própria; use a data do lançamento.");
        }
        Set<String> estados = situacoes == null ? Set.of() : situacoes.stream()
                .map(estado -> estado.trim().toUpperCase(Locale.ROOT))
                .collect(java.util.stream.Collectors.toSet());
        if (estados.isEmpty() || !Set.of("CREDITADO", "DESCONTADO").containsAll(estados)) {
            throw new IllegalArgumentException("Selecione uma situação válida.");
        }
        if (estados.contains("DESCONTADO")) {
            throw new IllegalArgumentException(
                    "O modelo financeiro não registra crédito descontado/aplicado à conta a pagar; essa regra permanece pendente.");
        }
        if (detalharUtilizado || detalharDisponivel) {
            throw new IllegalArgumentException(
                    "O saldo utilizado/disponível não pode ser calculado sem um vínculo financeiro explícito; essa regra permanece pendente.");
        }
    }

    private String nomeEmpresa(long empresaId) {
        return empresas.findById(empresaId)
                .map(empresa -> empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                        ? empresa.getRazaoSocial()
                        : empresa.getNomeFantasia())
                .orElseThrow();
    }

    public record Opcoes(Long empresaId, String empresaNome) {}

    public record Resultado(String empresa, List<Linha> linhas) {}

    public record Linha(
            Long id,
            String fornecedor,
            String compra,
            String produto,
            String chaveNfe,
            BigDecimal quantidade,
            BigDecimal valorDevolvido,
            BigDecimal valorCreditado,
            LocalDate dataLancamento,
            Integer quantidadeItens) {
        Linha(
                Long id,
                String fornecedor,
                String compra,
                String produto,
                String chaveNfe,
                BigDecimal quantidade,
                BigDecimal valorDevolvido,
                BigDecimal valorCreditado,
                LocalDate dataLancamento) {
            this(id, fornecedor, compra, produto, chaveNfe, quantidade, valorDevolvido,
                    valorCreditado, dataLancamento, 1);
        }

        Linha comResumo(BigDecimal quantidadeTotal, BigDecimal valor, BigDecimal credito, Integer itens) {
            return new Linha(id, fornecedor, compra, itens + " item(ns) devolvido(s)", chaveNfe,
                    quantidadeTotal, valor, credito, dataLancamento, itens);
        }

        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("fornecedor", fornecedor);
            mapa.put("compra", compra);
            mapa.put("produto", produto);
            mapa.put("chaveNfe", Objects.toString(chaveNfe, ""));
            mapa.put("quantidade", quantidade);
            mapa.put("valorDevolvido", valorDevolvido);
            mapa.put("valorCreditado", valorCreditado);
            mapa.put("dataLancamento", DATA_PDF.format(dataLancamento));
            mapa.put("quantidadeItens", quantidadeItens);
            return mapa;
        }
    }
}
