package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CustoJasperTemplateTest {
    @Test
    void geraPdfDeDespesasEDeCustoXVenda() {
        Map<String,Object> params = new HashMap<>();
        params.put("NOME_EMPRESA", "TESTE_MVP_NERITECH"); params.put("TITULO", "Relatório de custo");
        params.put("PERIODO", "01/11/2026 a 14/11/2026"); params.put("DATA_REFERENCIA", "Emissão");
        params.put("SITUACOES", "Em aberto"); params.put("COLUNA_MES", "11/2026");
        params.put("EMISSAO", "14/11/2026"); params.put("HORA", "10:00:00");
        params.put("TOTAL", BigDecimal.valueOf(75)); params.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        Map<String,Object> despesas = new HashMap<>();
        despesas.put("codigo", "2.01"); despesas.put("descricao", "TESTE_MVP_DESPESA"); despesas.put("valor", BigDecimal.valueOf(75));
        Map<String,Object> pecas = new HashMap<>(); pecas.put("indicador", "Peças vendidas"); pecas.put("valor", BigDecimal.valueOf(175));
        var service = new JasperRelatorioService();
        byte[] despesasPdf = service.gerarRelatorioPdf("custo_despesas", params, List.of(despesas));
        byte[] despesasVazias = service.gerarRelatorioPdf("custo_despesas", params, List.of());
        byte[] pecasPdf = service.gerarRelatorioPdf("custo_venda_pecas", params, List.of(pecas));
        byte[] pecasVazias = service.gerarRelatorioPdf("custo_venda_pecas", params, List.of());
        assertPdf(despesasPdf); assertPdf(despesasVazias); assertPdf(pecasPdf); assertPdf(pecasVazias);
    }

    private void assertPdf(byte[] pdf) {
        assertTrue(pdf.length > 1000);
        assertTrue(new String(pdf, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));
    }
}
