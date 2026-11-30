package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ClientesJasperTemplateTest {
    @ParameterizedTest
    @ValueSource(strings = {"clientes_relatorio", "clientes_sem_movimentacao"})
    void geraPdfComDadosESemResultados(String modelo) throws Exception {
        var jasper = new JasperRelatorioService();
        var parametros = Map.<String, Object>of(
                "NOME_EMPRESA", "Oficina QA", "TITULO", "Clientes",
                "PERIODO", "Novembro", "EMISSAO", "30/11/2026", "TOTAL", 1);
        var linha = Map.of("nome", "Pessoa ficticia QA");

        assertThat(texto(jasper.gerarRelatorioPdf(modelo, parametros, List.of(linha))))
                .contains("Oficina QA", "Pessoa ficticia QA");
        assertThat(texto(jasper.gerarRelatorioPdf(modelo, parametros, List.of())))
                .contains("Oficina QA")
                .doesNotContain("Pessoa ficticia QA");
    }

    private String texto(byte[] pdf) throws Exception {
        var leitor = new PdfReader(pdf);
        try {
            return new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
    }
}
