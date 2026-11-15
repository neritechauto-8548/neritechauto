package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class RelatorioOrdensServicoJasperTemplateTest {
    @Test
    void compilaTemplateComLinhasEEstadoVazio() {
        Map<String,Object> parametros=Map.of("NOME_EMPRESA","NERITECH AUTO","TITULO","Total de ordens de serviço (analítico)","PERIODO","01/10/2026 a 31/10/2026","EMISSAO","14/11/2026","HORA","16:00","TOTAL_OS",1,"TOTAL",145.0d);
        Map<String,Object> linha=Map.ofEntries(Map.entry("numeroOS","TESTE_MVP_OS08"),Map.entry("cliente","Cliente teste"),Map.entry("placa","ABC1234"),Map.entry("veiculo","Modelo teste"),Map.entry("tipo","ORCAMENTO"),Map.entry("situacao","Autorizado"),Map.entry("dataEntrada","01/10/2026"),Map.entry("dataAutorizacao","02/10/2026"),Map.entry("dataFechamento","—"),Map.entry("dataPrevisao","05/10/2026"),Map.entry("dataEntrega","06/10/2026"),Map.entry("valorPecas",20.0d),Map.entry("valorServicos",125.0d),Map.entry("custo",70.0d),Map.entry("valorTotal",145.0d),Map.entry("seguradora",""),Map.entry("orcamentista",""),Map.entry("area",""));
        JasperRelatorioService jasper=new JasperRelatorioService();
        byte[] pdf=jasper.gerarRelatorioPdf("relatorio_ordens_servico",parametros,List.of(linha));
        byte[] vazio=jasper.gerarRelatorioPdf("relatorio_ordens_servico",parametros,List.of());
        assertTrue(new String(pdf,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));
        assertTrue(vazio.length>1000);
    }
}
