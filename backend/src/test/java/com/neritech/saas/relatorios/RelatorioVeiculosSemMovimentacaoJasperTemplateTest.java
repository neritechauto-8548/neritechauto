package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioVeiculosSemMovimentacaoJasperTemplateTest {

    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void geraRelatorioComVeiculoEDataDaUltimaEntrada() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf(
                "veiculos_sem_movimentacao", parametros(), List.of(linha())));

        assertThat(texto).contains(
                "NERITECH QA 01",
                "Veículos sem movimentação",
                "Período: 29/11/2026 a 05/12/2026",
                "Q18A02",
                "QA18_MARCA_A",
                "QA18_MODELO_A",
                "QA18_CLIENTE_ATIVO",
                "05/11/2026",
                "Total de veículos: 1");
    }

    @Test
    void imprimeMensagemSemLinhas() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf(
                "veiculos_sem_movimentacao", parametros(), List.of()));

        assertThat(texto)
                .contains("NERITECH QA 01", "Período: 29/11/2026 a 05/12/2026", "Nenhum veículo sem movimentação")
                .doesNotContain("Q18A02");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "PERIODO", "29/11/2026 a 05/12/2026",
                "TOTAL", 1);
    }

    private Map<String, Object> linha() {
        return Map.of(
                "placa", "Q18A02",
                "marca", "QA18_MARCA_A",
                "modelo", "QA18_MODELO_A",
                "cliente", "QA18_CLIENTE_ATIVO",
                "situacao", "ATIVO",
                "ultimaEntrada", "05/11/2026");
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
