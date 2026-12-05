package com.neritech.saas.relatorios;

import static org.assertj.core.api.Assertions.assertThat;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.Test;

class RelatorioVdFinanceiroJasperTemplateTest {
    @Test
    void geraPdfA4ComDadosETambemNoEstadoVazio() throws Exception {
        var parametros = Map.<String, Object>of(
                "NOME_EMPRESA", "NERITECH QA 01",
                "TITULO", "Venda direta x Financeiro — Visão geral",
                "PERIODO", "01/12/2026 a 05/12/2026",
                "TOTAL", 1,
                "REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        var linha = Map.<String, Object>ofEntries(
                Map.entry("numeroOS", "QA_VD13_ABERTA"),
                Map.entry("cliente", "Cliente QA"),
                Map.entry("funcionario", "Vendedor responsável de nome extensíssimo QA"),
                Map.entry("dataReferencia", "04/12/2026"),
                Map.entry("situacao", "AUTORIZADA"),
                Map.entry("quantidadeFinanceiros", 1),
                Map.entry("valorVenda", new BigDecimal("300.00")),
                Map.entry("valorFinanceiro", new BigDecimal("250.00")),
                Map.entry("documentos", "Documento QA"),
                Map.entry("conciliacao", "VALOR DIVERGENTE"));
        var jasper = new JasperRelatorioService();

        byte[] comDados = jasper.gerarRelatorioPdf("vd_financeiro", parametros, List.of(linha));
        byte[] vazio = jasper.gerarRelatorioPdf("vd_financeiro", parametros, List.of());

        String textoComDados = texto(comDados);
        assertThat(textoComDados.replaceAll("\\s+", "")).contains("QA_VD13_ABERTA");
        assertThat(textoComDados).contains("NERITECH QA 01", "Vendedor responsável de nome extensíssimo QA",
                "VALOR DIVERGENTE", "Totais:", "R$ 300,00", "R$ 250,00");
        assertThat(texto(vazio)).contains("NERITECH QA 01", "Nenhuma venda encontrada")
                .doesNotContain("QA_VD13_ABERTA");
    }

    private String texto(byte[] pdf) throws Exception {
        assertThat(pdf).startsWith("%PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        var leitor = new PdfReader(pdf);
        try {
            assertThat(leitor.getNumberOfPages()).isEqualTo(1);
            assertThat(leitor.getPageSize(1).getWidth()).isEqualTo(595f);
            assertThat(leitor.getPageSize(1).getHeight()).isEqualTo(842f);
            return new PdfTextExtractor(leitor).getTextFromPage(1).replaceAll("[\\s\\u00A0]+", " ");
        } finally {
            leitor.close();
        }
    }
}
