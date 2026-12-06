package com.neritech.saas.relatorios;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioCotacoesJasperTemplateTest {
    private final JasperRelatorioService jasper = new JasperRelatorioService();

    @Test
    void pdfPreenchidoImprimeGrupoEItem() throws Exception {
        var parametros = parametros(1);
        var linha = Map.of(
                "grupo", "QA31 Fornecedor A",
                "cotacaoId", 31L,
                "dataCriacao", "06/12/2026",
                "situacao", "CONFIGURANDO",
                "tipoItem", "PECA",
                "descricao", "QA31 item com O.S.",
                "quantidade", new BigDecimal("2.00"),
                "ordemServico", "QA-3100",
                "placa", "QAV3100",
                "fornecedor", "QA31 Fornecedor A");

        assertThat(texto(jasper.gerarRelatorioPdf("cotacoes_relatorio", parametros, List.of(linha))))
                .contains("QA31 Fornecedor A", "QA31 item com O.S.", "CONFIGURANDO");
    }

    @Test
    void pdfVazioImprimeMensagemSemLinhaDeDados() throws Exception {
        assertThat(texto(jasper.gerarRelatorioPdf("cotacoes_relatorio", parametros(0), List.of())))
                .contains("Nenhuma cotação encontrada para os filtros.")
                .doesNotContain("QA31");
    }

    private Map<String, Object> parametros(int total) {
        return Map.of(
                "EMPRESA", "NERITECH QA 01",
                "TOTAL", total,
                "PERIODO", "06/12/2026 a 06/12/2026",
                "MODELO", "ITENS_POR_FORNECEDOR");
    }

    private String texto(byte[] pdf) throws Exception {
        var leitor = new PdfReader(pdf);
        try {
            var texto = new StringBuilder();
            var extrator = new PdfTextExtractor(leitor);
            for (int pagina = 1; pagina <= leitor.getNumberOfPages(); pagina++) {
                texto.append(extrator.getTextFromPage(pagina)).append('\n');
            }
            return texto.toString();
        } finally {
            leitor.close();
        }
    }
}
