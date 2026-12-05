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

class RelatorioOsNotaJasperTemplateTest {
    @Test
    void geraPdfFiscalPreenchidoEEstadoVazioEmPortuguesBrasileiro() throws Exception {
        var parametros = Map.<String, Object>of(
                "NOME_EMPRESA", "NERITECH QA 01",
                "TITULO", "O.S. x Nota fiscal",
                "PERIODO", "03/12/2026 a 05/12/2026",
                "TOTAL", 1,
                "REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        var linha = Map.<String, Object>ofEntries(
                Map.entry("numeroOS", "TESTE_MVP_OS11_NFE1"),
                Map.entry("cliente", "Cliente QA relatório"),
                Map.entry("dataReferencia", "03/12/2026"),
                Map.entry("situacaoOS", "QA 11 - Finalizada"),
                Map.entry("quantidade", 1),
                Map.entry("notas", "991100001 / 1"),
                Map.entry("situacoesNota", "AUTORIZADA"),
                Map.entry("tiposNota", "NF-e"),
                Map.entry("valorNotas", new BigDecimal("1234.56")),
                Map.entry("temFinanceiro", "Sim"));
        var jasper = new JasperRelatorioService();

        String preenchido = texto(jasper.gerarRelatorioPdf("os_nota_fiscal", parametros, List.of(linha)));
        String vazio = texto(jasper.gerarRelatorioPdf("os_nota_fiscal", parametros, List.of()));

        assertThat(preenchido).contains("NERITECH QA 01", "TESTE_MVP_OS11_NFE1", "AUTORIZADA",
                "NF-e", "R$", "1.234,56", "Página 1");
        assertThat(vazio).contains("NERITECH QA 01", "O.S. x Nota fiscal", "Nenhuma nota ou ordem encontrada")
                .doesNotContain("null", "TESTE_MVP_OS11_NFE1");
    }

    private String texto(byte[] pdf) throws Exception {
        assertThat(pdf).startsWith("%PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        var leitor = new PdfReader(pdf);
        try {
            return new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
    }
}
