package com.neritech.saas.relatorios;

import net.sf.jasperreports.engine.JasperCompileManager;
import net.sf.jasperreports.engine.JasperExportManager;
import net.sf.jasperreports.engine.JasperFillManager;
import net.sf.jasperreports.engine.data.JRBeanCollectionDataSource;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;

class DiagnosticoJasperTemplateTest {
    @Test
    void compilaEExportaRelatorioComDadosDeDiagnostico() throws Exception {
        try (InputStream template = getClass().getResourceAsStream("/reports/diagnostico.jrxml")) {
            assertTrue(template != null, "O template Jasper do diagnóstico deve estar no classpath.");
            var report = JasperCompileManager.compileReport(template);
            var parameters = new java.util.HashMap<String, Object>(Map.<String, Object>ofEntries(
                    Map.entry("empresaNome", "TESTE_MVP_ Oficina"),
                    Map.entry("empresaCnpj", "00.000.000/0001-00"),
                    Map.entry("numero", "TESTE_MVP_001"),
                    Map.entry("emitidoEm", "12/11/2026 10:00"),
                    Map.entry("dataEntrada", "12/11/2026 09:00"),
                    Map.entry("dataDiagnostico", "12/11/2026 09:30"),
                    Map.entry("funcionario", "TESTE_MVP_ Técnico"),
                    Map.entry("clienteNome", "TESTE_MVP_ Cliente"),
                    Map.entry("clienteDocumento", "00.000.000-00"),
                    Map.entry("clienteTelefone", "(85) 99999-0000"),
                    Map.entry("clienteEmail", "teste@example.invalid"),
                    Map.entry("clienteEndereco", "Rua de Teste, 1 - Fortaleza"),
                    Map.entry("placa", "TST0A00"),
                    Map.entry("veiculo", "Marca Modelo"),
                    Map.entry("veiculoAno", "2020"),
                    Map.entry("veiculoKm", "50000"),
                    Map.entry("veiculoChassi", "TESTE_MVP_CHASSI"),
                    Map.entry("veiculoCorCombustivel", "Prata Flex"),
                    Map.entry("acessorios", "Ar condicionado"),
                    Map.entry("relato", "Ruído ao frear"),
                    Map.entry("totalPendentes", "1"),
                    Map.entry("problema", "Pastilha desgastada"),
                    Map.entry("causa", "Desgaste por uso"),
                    Map.entry("solucao", "Substituição das pastilhas"),
                    Map.entry("observacoes", "Dados sintéticos para teste do template."),
                    Map.entry("urgencia", "MEDIA")));
            var rows = List.of(
                    Map.of("nome", "Pastilha de freio", "situacao", "SUBSTITUIR"),
                    Map.of("nome", "Disco de freio", "situacao", "REPARAR"));
            var print = JasperFillManager.fillReport(report, parameters, new JRBeanCollectionDataSource(rows));
            byte[] pdf = JasperExportManager.exportReportToPdf(print);
            assertTrue(pdf.length > 500, "O relatório preenchido deve gerar um PDF não vazio.");
            assertTrue(new String(pdf, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"),
                    "A saída deve ser um arquivo PDF válido.");
        }
    }
}
