package com.neritech.saas.relatorios;

import static org.assertj.core.api.Assertions.assertThat;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import net.sf.jasperreports.engine.JRParameter;
import org.junit.jupiter.api.Test;

class RelatorioComissaoFinanceiroJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void geraPdfComDadosFinanceirosEmPtBr() throws Exception {
        byte[] pdf = jasper.gerarRelatorioPdf("comissao_financeiro", parametros(), List.of(linha()));
        String texto = texto(pdf);

        assertThat(texto).contains(
                "NERITECH QA 01",
                "Comissão por financeiro",
                "10/01/2026 a 20/01/2026",
                "QA21_A_ABERTO",
                "QA21 Documento A",
                "=1+1 QA21_FORMULA",
                "R$ 1.000,00",
                "10,00%",
                "R$ 5,00",
                "R$ 100,00",
                "EM ABERTO",
                "Registros de comissão: 1");
    }

    @Test
    void geraPdfVazioComEmpresaPeriodoEMensagem() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("comissao_financeiro", parametros(), List.of()));

        assertThat(texto)
                .contains("NERITECH QA 01", "10/01/2026 a 20/01/2026",
                        "Nenhuma comissão financeira encontrada para os filtros.")
                .doesNotContain("QA21_A_ABERTO");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "PERIODO", "10/01/2026 a 20/01/2026",
                "TOTAL", 1,
                JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
    }

    private Map<String, Object> linha() {
        return Map.ofEntries(
                Map.entry("funcionario", "Administrador QA 01"),
                Map.entry("numeroOS", "QA21_A_ABERTO"),
                Map.entry("documentos", "QA21 Documento A"),
                Map.entry("dataReferencia", "10/01/2026"),
                Map.entry("tipoComissao", "=1+1 QA21_FORMULA"),
                Map.entry("baseCalculo", new BigDecimal("1000.00")),
                Map.entry("percentual", new BigDecimal("10.00")),
                Map.entry("comissao", new BigDecimal("100.00")),
                Map.entry("desconto", new BigDecimal("5.00")),
                Map.entry("situacao", "EM ABERTO"));
    }

    private String texto(byte[] pdf) throws Exception {
        PdfReader reader = new PdfReader(pdf);
        try {
            return new PdfTextExtractor(reader).getTextFromPage(1);
        } finally {
            reader.close();
        }
    }
}
