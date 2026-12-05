package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioVeiculosJasperTemplateTest {

    @Test
    void geraPdfComVeiculoEAvisoDeResultadoVazio() throws Exception {
        var parametros = Map.<String, Object>of(
                "NOME_EMPRESA", "NERITECH QA 01",
                "TITULO", "Veículos",
                "EMISSAO", "05/12/2026",
                "TOTAL", 1);
        var linha = Map.<String, Object>ofEntries(
                Map.entry("placa", "Q16QA01"),
                Map.entry("marca", "QA16_MARCA_A"),
                Map.entry("modelo", "QA16_MODELO_A"),
                Map.entry("anoFabricacao", 2021),
                Map.entry("anoModelo", 2022),
                Map.entry("cor", "Azul"),
                Map.entry("renavam", "QA16RENAVAMA"),
                Map.entry("chassi", "QA16CHASSIA"),
                Map.entry("situacao", "ATIVO"),
                Map.entry("cliente", "QA16_CLIENTE_A"),
                Map.entry("quilometragem", 12345));
        var jasper = new JasperRelatorioService();

        assertThat(texto(jasper.gerarRelatorioPdf("relatorio_veiculos", parametros, List.of(linha))))
                .contains("NERITECH QA 01", "Q16QA01", "QA16_MODELO_A", "QA16_CLIENTE_A", "Total de veículos: 1");
        assertThat(texto(jasper.gerarRelatorioPdf("relatorio_veiculos", parametros, List.of())))
                .contains("NERITECH QA 01", "Nenhum veículo cadastrado na matriz.")
                .doesNotContain("Q16QA01");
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
