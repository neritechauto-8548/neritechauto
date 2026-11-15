package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class RelatorioPatioJasperTemplateTest {
    @Test
    void compilaRelatorioDePatioComEsemLinhas() {
        Map<String,Object> params=new HashMap<>();params.put("NOME_EMPRESA","TESTE_MVP_EMPRESA");params.put("PERIODO","01/11/2026 a 14/11/2026");params.put("DATA_REFERENCIA","Data de entrada");params.put("EMISSAO","14/11/2026");params.put("HORA","12:00:00");params.put("TOTAL",1);
        Map<String,Object> linha=new HashMap<>();linha.put("numeroOrcamento","TESTE_MVP_00001");linha.put("placa","TESTE01");linha.put("veiculo","Veículo teste");linha.put("cliente","Cliente teste");linha.put("orcamentista","Responsável teste");linha.put("situacao","Recepção");linha.put("status","Em serviço");linha.put("funcionario","Mecânico teste");linha.put("servicos","Troca de filtros");linha.put("pecas","Filtro de óleo");linha.put("duracao","01:00:00");
        var service=new JasperRelatorioService();byte[] pdf=service.gerarRelatorioPdf("relatorio_patio",params,List.of(linha));byte[] vazio=service.gerarRelatorioPdf("relatorio_patio",params,List.of());
        assertPdf(pdf);assertPdf(vazio);
    }
    private void assertPdf(byte[] bytes){assertTrue(bytes.length>1000);assertTrue(new String(bytes,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));}
}
