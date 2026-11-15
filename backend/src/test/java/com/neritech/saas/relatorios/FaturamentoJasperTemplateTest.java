package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FaturamentoJasperTemplateTest {
    @Test
    void geraPdfRealFiscalETotaisDoPeriodo() throws Exception {
        Map<String,Object> params=new HashMap<>();
        params.put("NOME_EMPRESA","TESTE_MVP_NERITECH");
        params.put("TITULO","Faturamento (Real x Fiscal)");
        params.put("PERIODO","01/11/2026 a 30/11/2026");
        params.put("EMISSAO","14/11/2026");
        params.put("HORA","10:00:00");
        params.put("MES","11/2026");
        params.put("REPORT_LOCALE",Locale.forLanguageTag("pt-BR"));
        Map<String,Object> linha=new HashMap<>();
        linha.put("mes","11/2026");linha.put("real",BigDecimal.valueOf(1000));linha.put("fiscal",BigDecimal.valueOf(900));
        linha.put("passagens",1L);linha.put("ticketMedio",BigDecimal.valueOf(1000));linha.put("pecas",BigDecimal.valueOf(600));
        linha.put("servicos",BigDecimal.valueOf(400));linha.put("ticketMedioPecas",BigDecimal.valueOf(600));
        linha.put("ticketMedioServicos",BigDecimal.valueOf(400));linha.put("pagamentos",BigDecimal.valueOf(125));
        linha.put("recebimentos",BigDecimal.valueOf(700));
        var service=new JasperRelatorioService();
        byte[] pdf=service.gerarRelatorioPdf("faturamento",params,List.of(linha));
        byte[] vazio=service.gerarRelatorioPdf("faturamento",params,List.of());
        byte[] comparativo=service.gerarRelatorioPdf("faturamento_real_fiscal",params,List.of(linha));
        Files.write(Path.of(System.getProperty("java.io.tmpdir"),"neritech-faturamento-jasper-test.pdf"),pdf);
        Files.write(Path.of(System.getProperty("java.io.tmpdir"),"neritech-faturamento-jasper-empty-test.pdf"),vazio);
        Files.write(Path.of(System.getProperty("java.io.tmpdir"),"neritech-faturamento-real-fiscal-test.pdf"),comparativo);
        assertTrue(pdf.length>1000);
        assertTrue(vazio.length>1000);
        assertTrue(comparativo.length>1000);
        assertTrue(new String(pdf,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));
    }
}
