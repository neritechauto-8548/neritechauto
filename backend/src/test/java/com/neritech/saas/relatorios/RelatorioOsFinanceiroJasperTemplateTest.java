package com.neritech.saas.relatorios;

import static org.assertj.core.api.Assertions.assertThat;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class RelatorioOsFinanceiroJasperTemplateTest {
    @Test
    void geraPdfComDadosEEstadoVazio() throws Exception {
        var parametros = Map.<String, Object>of(
                "NOME_EMPRESA", "NERITECH QA 01",
                "TITULO", "O.S. sem financeiro ou com valor divergente",
                "PERIODO", "01/01/2026 a 31/12/2026",
                "DATA_REFERENCIA", "Entrega",
                "VALOR_COMPARADO", "Valor bruto",
                "TOTAL_OS", 1,
                "REPORT_LOCALE", java.util.Locale.forLanguageTag("pt-BR"));
        var linha = Map.<String, Object>ofEntries(
                Map.entry("numeroOS", "TESTE_MVP_OS10_FIN"),
                Map.entry("cliente", "Cliente de teste"),
                Map.entry("placa", "ABC1D23"),
                Map.entry("funcionario", "Funcionário QA"),
                Map.entry("dataReferencia", "05/12/2026"),
                Map.entry("situacao", "Finalizada"),
                Map.entry("quantidadeFinanceiros", 1),
                Map.entry("valorOrdem", new BigDecimal("100.00")),
                Map.entry("valorBruto", new BigDecimal("100.00")),
                Map.entry("valorLiquido", new BigDecimal("95.00")),
                Map.entry("documentos", "Dinheiro"),
                Map.entry("situacaoFinanceira", "VALOR DIVERGENTE"));
        var jasper = new JasperRelatorioService();

        byte[] pdfComDados = jasper.gerarRelatorioPdf("os_financeiro", parametros, List.of(linha));
        byte[] pdfVazio = jasper.gerarRelatorioPdf("os_financeiro", parametros, List.of());
        String comDados = texto(pdfComDados);
        String vazio = texto(pdfVazio);

        assertThat(comDados).contains("NERITECH QA 01", "TESTE_MVP_OS10_FIN", "Cliente de teste",
                "VALOR DIVERGENTE", "R$", "100,00", "95,00");
        assertThat(vazio).contains("NERITECH QA 01", "Nenhuma ordem encontrada").doesNotContain("TESTE_MVP_OS10_FIN");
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
