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

class RelatorioComissaoFuncionarioJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void geraPdfAgrupadoComTotalPagoEmPtBr() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("comissao_funcionario", parametros(), List.of(linha())));

        assertThat(texto).contains(
                "Empresa: NERITECH QA 01",
                "Comissão por funcionário",
                "Período: 01/04/2026 a 30/04/2026",
                "Funcionário: Administrador QA 01",
                "QA22_OS_PRINCIPAL",
                "=1+1 QA22_FORMULA",
                "R$ 1.000,00",
                "10,00%",
                "R$ 2,50",
                "R$ 72,00",
                "Subtotal pago:",
                "Total pago:");
    }

    @Test
    void geraPdfVazioComEmpresaPeriodoEMensagem() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf(
                "comissao_funcionario",
                parametros(),
                List.of()));

        assertThat(texto)
                .contains("Empresa: NERITECH QA 01", "Período: 01/04/2026 a 30/04/2026",
                        "Nenhuma comissão paga encontrada para o período e filtros.")
                .doesNotContain("QA22_OS_PRINCIPAL");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "PERIODO", "01/04/2026 a 30/04/2026",
                "TOTAL", 1,
                "TOTAL_PAGO", new BigDecimal("72.00"),
                "AGRUPAR_FUNCIONARIO", true,
                "EXIBIR_EMPRESA", true,
                JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
    }

    private Map<String, Object> linha() {
        return Map.ofEntries(
                Map.entry("funcionarioChave", "id:1"),
                Map.entry("funcionario", "Administrador QA 01"),
                Map.entry("numeroOS", "QA22_OS_PRINCIPAL"),
                Map.entry("placa", "QA22ABC"),
                Map.entry("cliente", "QA22 CLIENTE"),
                Map.entry("dataPagamento", "10/04/2026"),
                Map.entry("tipoComissao", "=1+1 QA22_FORMULA"),
                Map.entry("baseCalculo", new BigDecimal("1000.00")),
                Map.entry("percentual", new BigDecimal("10.00")),
                Map.entry("comissao", new BigDecimal("75.00")),
                Map.entry("desconto", new BigDecimal("2.50")),
                Map.entry("valorPago", new BigDecimal("72.00")));
    }

    private String texto(byte[] pdf) throws Exception {
        PdfReader leitor = new PdfReader(pdf);
        try {
            return new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
    }
}
