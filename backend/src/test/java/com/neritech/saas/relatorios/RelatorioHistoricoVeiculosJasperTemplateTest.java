package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioHistoricoVeiculosJasperTemplateTest {

    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void imprimeCamposDoHistoricoEOpcoesSelecionadas() throws Exception {
        String texto = gerarTexto(parametros(true, true), List.of(linha()));

        assertThat(texto).contains(
                "NERITECH QA 01",
                "Histórico de veículos",
                "Q17OS_CLOSE",
                "Q17QA01",
                "QA17_MARCA_A",
                "QA17_MODELO_A",
                "QA17_SERVICO_COM_COMISSAO",
                "QA17_PRODUTIVO_A",
                "Unitário",
                "Desconto",
                "Total",
                "Itens históricos: 1");
    }

    @Test
    void ocultaProdutivoEValoresQuandoOpcoesNaoForamSelecionadas() throws Exception {
        String texto = gerarTexto(parametros(false, false), List.of(linha()));

        assertThat(texto)
                .contains("Q17OS_CLOSE", "Q17QA01", "QA17_SERVICO_COM_COMISSAO")
                .doesNotContain("QA17_PRODUTIVO_A", "Unitário", "Desconto", "Total 95");
    }

    @Test
    void geraEstadoSemLinhasSemExporDadosDeOutroRelatorio() throws Exception {
        String texto = gerarTexto(parametros(false, false), List.of());

        assertThat(texto)
                .contains("NERITECH QA 01", "Nenhuma O.S. fechada ou autorizada encontrada.")
                .doesNotContain("Q17QA01", "Itens históricos: 0");
    }

    private Map<String, Object> parametros(boolean comissionado, boolean valores) {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "SO_AUTORIZADAS", false,
                "MOSTRAR_COMISSIONADO", comissionado,
                "MOSTRAR_VALORES", valores,
                "TOTAL", 1);
    }

    private Map<String, Object> linha() {
        return Map.ofEntries(
                Map.entry("cliente", "QA17_CLIENTE_A"),
                Map.entry("placa", "Q17QA01"),
                Map.entry("marca", "QA17_MARCA_A"),
                Map.entry("modelo", "QA17_MODELO_A"),
                Map.entry("numeroOS", "Q17OS_CLOSE"),
                Map.entry("dataOS", "01/12/2026"),
                Map.entry("statusOS", "QA 17 - Finalizada"),
                Map.entry("tipo", "SERVICO"),
                Map.entry("descricao", "QA17_SERVICO_COM_COMISSAO"),
                Map.entry("quantidade", BigDecimal.ONE),
                Map.entry("valorUnitario", new BigDecimal("100.00")),
                Map.entry("desconto", new BigDecimal("5.00")),
                Map.entry("valorFinal", new BigDecimal("95.00")),
                Map.entry("comissionado", "QA17_PRODUTIVO_A"));
    }

    private String gerarTexto(Map<String, Object> parametros, List<Map<String, Object>> linhas) throws Exception {
        byte[] conteudo = jasper.gerarRelatorioPdf("historico_veiculos_relatorio", parametros, linhas);
        PdfReader leitor = new PdfReader(conteudo);
        try {
            return new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
    }
}
