package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CurvaAbcJasperTemplateTest {
    @Test
    void compilaTemplateEExportaUmaLinhaDaCurvaAbc() {
        var params = Map.<String, Object>of(
                "NOME_EMPRESA", "TESTE_MVP_NERITECH",
                "TITULO", "Relatório de Curva ABC",
                "PERIODO", "01/10/2026 até 31/10/2026",
                "FONTE", "AMBOS",
                "CLASSIFICACAO", "Quantidade",
                "SITUACOES", "ABERTOS",
                "EMISSAO", "14/11/2026",
                "HORA", "09:00:00");
        var linha = Map.<String, Object>of(
                "cpfCnpj", "00000000000",
                "cliente", "TESTE_MVP_CLIENTE_CURVA_ABC",
                "quantidade", BigDecimal.valueOf(3),
                "valorTotal", BigDecimal.valueOf(579),
                "percentual", BigDecimal.valueOf(100),
                "percentualAcumulado", BigDecimal.valueOf(100),
                "classe", "A");

        byte[] pdf = new JasperRelatorioService().gerarRelatorioPdf("curva_abc", params, List.of(linha));
        try {
            java.nio.file.Files.write(java.nio.file.Path.of(System.getProperty("java.io.tmpdir"), "neritech-curva-abc-jrxml-test.pdf"), pdf);
            byte[] vazio = new JasperRelatorioService().gerarRelatorioPdf("curva_abc", params, List.of());
            java.nio.file.Files.write(java.nio.file.Path.of(System.getProperty("java.io.tmpdir"), "neritech-curva-abc-jrxml-empty-test.pdf"), vazio);
            assertTrue(vazio.length > 1000, "O PDF da Curva ABC deve ser gerado sem dados.");
        } catch (java.io.IOException e) {
            throw new AssertionError("Nao foi possivel salvar o PDF de evidencia", e);
        }

        assertTrue(pdf.length > 1000, "O PDF da Curva ABC deve conter o cabeçalho e uma linha de dados.");
        assertTrue(new String(pdf, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));
    }
}
