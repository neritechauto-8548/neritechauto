package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CurvaAbcComprasJasperTemplateTest {
    @Test
    void compilaTemplateComResumoDetalheComPercentuaisNulosEEstadoVazio() {
        JasperRelatorioService jasper = new JasperRelatorioService();
        Map<String, Object> parametros = Map.of(
                "EMPRESA", "QA32 Empresa",
                "PERIODO", "06/12/2026 até 06/12/2026",
                "CLASSIFICACAO", "Quantidade",
                "TOTAL_PRODUTOS", 3,
                "ANALITICO", true);

        Map<String, Object> resumo = new HashMap<>();
        resumo.put("nivel", "RESUMO");
        resumo.put("produto", "QA32 Produto A");
        resumo.put("codigo", "QA32-A");
        resumo.put("tipoProduto", "PECA");
        resumo.put("unidade", "UN");
        resumo.put("quantidade", BigDecimal.valueOf(85));
        resumo.put("valor", BigDecimal.valueOf(850));
        resumo.put("percentual", BigDecimal.valueOf(85));
        resumo.put("percentualAcumulado", BigDecimal.valueOf(85));
        resumo.put("classe", "A");
        resumo.put("fornecedor", "");
        resumo.put("compraId", null);
        resumo.put("documento", "");
        resumo.put("chaveNfe", "");
        resumo.put("dataReferencia", "");
        resumo.put("descricaoItem", "");

        Map<String, Object> detalhe = new HashMap<>();
        detalhe.put("nivel", "DETALHE");
        detalhe.put("produto", "QA32 Produto A");
        detalhe.put("codigo", "QA32-A");
        detalhe.put("tipoProduto", "PECA");
        detalhe.put("unidade", "UN");
        detalhe.put("quantidade", BigDecimal.valueOf(85));
        detalhe.put("valor", BigDecimal.valueOf(850));
        detalhe.put("percentual", null);
        detalhe.put("percentualAcumulado", null);
        detalhe.put("classe", "");
        detalhe.put("fornecedor", "QA32 Fornecedor A");
        detalhe.put("compraId", 32L);
        detalhe.put("documento", "QA32_DOC");
        detalhe.put("chaveNfe", "");
        detalhe.put("dataReferencia", "06/12/2026");
        detalhe.put("descricaoItem", "QA32 item de teste");

        byte[] preenchido = jasper.gerarRelatorioPdf("curva_abc_compras", parametros, List.of(resumo, detalhe));
        byte[] vazio = jasper.gerarRelatorioPdf("curva_abc_compras", parametros, List.of());

        assertPdfValido(preenchido);
        assertPdfValido(vazio);
    }

    private void assertPdfValido(byte[] pdf) {
        assertTrue(pdf.length > 1000, "O template da Curva ABC de compras deve gerar um PDF não vazio.");
        assertTrue(new String(pdf, 0, 4, StandardCharsets.US_ASCII).equals("%PDF"));
    }
}
