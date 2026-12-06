package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioEntregaMateriaisJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void exportaPdfComDadosEValoresDoRelatorio() throws Exception {
        var parametros = parametros();
        var linha = Map.<String, Object>ofEntries(
                Map.entry("data", "06/12/2026"), Map.entry("operacao", "ENTREGA"),
                Map.entry("funcionario", "QA34_FUNCIONARIO_A"), Map.entry("estoquista", "QA34_ESTOQUISTA_A"),
                Map.entry("agrupadoPor", "QA34_FUNCIONARIO_A"), Map.entry("numeroOs", "QA34_OS_001"),
                Map.entry("tipoProduto", "INSUMO"), Map.entry("codigo", "QA34_INSUMO_A"),
                Map.entry("descricao", "QA34 Insumo A"), Map.entry("quantidade", new BigDecimal("4.00")),
                Map.entry("valorUnitario", new BigDecimal("25.00")), Map.entry("valorTotal", new BigDecimal("100.00")));
        String texto = texto(jasper.gerarRelatorioPdf("entrega_materiais_relatorio", parametros, List.of(linha)));

        assertThat(texto).contains("06/12/2026", "QA34_INSUMO_A", "QA34 Insumo A")
                .doesNotContain("null");
    }

    @Test
    void exportaPdfInformativoQuandoNaoHaRegistros() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("entrega_materiais_relatorio", parametros(), List.of()));

        assertThat(texto).contains("Nenhum registro no período informado.")
                .doesNotContain("null", "QA34_");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "PERIODO", "06/12/2026 até 06/12/2026",
                "TITULO", "Entrega de materiais",
                "AGRUPAMENTO", "Funcionário",
                "TOTAL_ITENS", 1,
                "TOTAL_QUANTIDADE", new BigDecimal("4.00"));
    }

    private String texto(byte[] pdf) throws Exception {
        assertThat(pdf).startsWith("%PDF".getBytes(StandardCharsets.US_ASCII));
        var leitor = new PdfReader(pdf);
        try {
            return new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
    }
}
