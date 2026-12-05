package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import net.sf.jasperreports.engine.JRParameter;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioComissaoMovimentacaoJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void exportaComissaoComValoresEmPtBr() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("comissao_movimentacao", parametros(), List.of(linha())));

        assertThat(texto).contains(
                "NERITECH QA 01",
                "Comissão por movimentação",
                "QA20_OS_1001",
                "QA20_CLIENTE",
                "QA20_TROCA DE ÓLEO",
                "R$ 1.234,50",
                "R$ 185,18",
                "1,00",
                "15,00",
                "Registros de comissão: 1");
    }

    @Test
    void exibeEmpresaEMensagemQuandoNaoHaComissoes() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("comissao_movimentacao", parametros(), List.of()));

        assertThat(texto)
                .contains("NERITECH QA 01", "Nenhuma comissão persistida encontrada para os filtros.")
                .doesNotContain("QA20_OS_1001");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "PERIODO", "01/12/2026 a 05/12/2026",
                "TOTAL", 1,
                JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
    }

    private Map<String, Object> linha() {
        return Map.ofEntries(
                Map.entry("numeroOS", "QA20_OS_1001"),
                Map.entry("tipoOS", "ORCAMENTO"),
                Map.entry("cliente", "QA20_CLIENTE"),
                Map.entry("placa", "ABC1D23"),
                Map.entry("funcionario", "QA20_FUNCIONARIO"),
                Map.entry("situacao", "FECHADA"),
                Map.entry("dataReferencia", "05/12/2026"),
                Map.entry("descricao", "QA20_TROCA DE ÓLEO"),
                Map.entry("quantidade", new BigDecimal("1.00")),
                Map.entry("valorBase", new BigDecimal("1234.50")),
                Map.entry("percentual", new BigDecimal("15.00")),
                Map.entry("comissao", new BigDecimal("185.18")));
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
