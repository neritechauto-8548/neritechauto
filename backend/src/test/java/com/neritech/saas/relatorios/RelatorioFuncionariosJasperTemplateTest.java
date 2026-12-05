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

class RelatorioFuncionariosJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void imprimeFuncionarioComEmpresaEColunasDoRelatorio() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("relatorio_funcionarios", parametros(), List.of(linha())));

        assertThat(texto).contains(
                "NERITECH QA 01",
                "Relatório de funcionários",
                "QA19_FUNCIONARIO_TESTE",
                "Masculino",
                "QA19_AREA_TESTE",
                "QA19_CARGO_TESTE",
                "5.200,00",
                "Funcionários: 1");
    }

    @Test
    void exibeEmpresaEMensagemQuandoNaoHaFuncionarios() throws Exception {
        String texto = texto(jasper.gerarRelatorioPdf("relatorio_funcionarios", parametros(), List.of()));

        assertThat(texto)
                .contains("NERITECH QA 01", "Nenhum funcionário encontrado para os filtros selecionados.")
                .doesNotContain("QA19_FUNCIONARIO_TESTE");
    }

    private Map<String, Object> parametros() {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "TOTAL", 1,
                JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
    }

    private Map<String, Object> linha() {
        return Map.ofEntries(
                Map.entry("nome", "QA19_FUNCIONARIO_TESTE"),
                Map.entry("matricula", "Q19TESTE"),
                Map.entry("cpf", ""),
                Map.entry("situacao", "ATIVO"),
                Map.entry("genero", "Masculino"),
                Map.entry("area", "QA19_AREA_TESTE"),
                Map.entry("cargo", "QA19_CARGO_TESTE"),
                Map.entry("estado", "SP"),
                Map.entry("cidade", "São Paulo"),
                Map.entry("salario", new BigDecimal("5200.00")),
                Map.entry("aniversario", "15/12/1990"),
                Map.entry("admissao", "10/01/2020"));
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
