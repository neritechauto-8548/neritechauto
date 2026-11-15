package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ServicosFuturosJasperTemplateTest {
    @Test
    void compilaRelatorioComEsemAgendamentos() {
        Map<String,Object> parametros=new HashMap<>();parametros.put("NOME_EMPRESA","TESTE_MVP_EMPRESA");parametros.put("PERIODO","01/04/2027 - 30/04/2027");parametros.put("EMISSAO","14/11/2026");parametros.put("HORA","12:00:00");
        Map<String,Object> linha=Map.of("numeroAgendamento","TESTE_MVP_0001","data","15/04/2027","hora","09:30","cliente","Cliente TESTE_MVP","placa","ABC1234","veiculo","Veículo de teste","servicos","Revisão","status","CONFIRMADO");
        JasperRelatorioService service=new JasperRelatorioService();assertPdf(service.gerarRelatorioPdf("relatorio_servicos_futuros",parametros,List.of(linha)));assertPdf(service.gerarRelatorioPdf("relatorio_servicos_futuros",parametros,List.of()));
    }
    private void assertPdf(byte[] bytes){assertTrue(bytes.length>1000);assertTrue(new String(bytes,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF"));}
}
