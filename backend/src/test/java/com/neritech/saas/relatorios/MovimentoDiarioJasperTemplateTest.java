package com.neritech.saas.relatorios;
import static org.junit.jupiter.api.Assertions.*;
import java.util.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
class MovimentoDiarioJasperTemplateTest {
 @Test void geraPdfComRegistrosECustoDesconhecido() {
  Map<String,Object> linha=new HashMap<>();linha.put("numeroOS","TESTE_MVP_MD09");linha.put("data","14/11/2026");linha.put("descricao","Serviço com custo histórico não informado");linha.put("tipo","SERVICO");linha.put("grupo","14/11/2026");linha.put("chaveGrupo","2026-11-14");linha.put("quantidade",BigDecimal.ONE);linha.put("custo",null);linha.put("venda",new BigDecimal("125.50"));
  byte[] pdf=new JasperRelatorioService().gerarRelatorioPdf("movimento_diario",Map.of("NOME_EMPRESA","TESTE_MVP_EMPRESA","PERIODO","01/11/2026 a 14/11/2026","TOTAL_VENDA",new BigDecimal("125.50")),List.of(linha));
  assertTrue(pdf.length>1000);assertEquals("%PDF",new String(pdf,0,4,java.nio.charset.StandardCharsets.US_ASCII));
 }
 @Test void naoFundeGruposComMesmoNomeEReiniciaSubtotais() throws Exception {
  var linhas=new ArrayList<Map<String,Object>>();
  for(int i=1;i<=2;i++){
   Map<String,Object> l=new HashMap<>();l.put("numeroOS","TESTE_MVP_"+i);l.put("data","14/11/2026");l.put("descricao","Item "+i);l.put("tipo","PRODUTO");l.put("grupo","Cliente homônimo");l.put("chaveGrupo",String.valueOf(i));l.put("quantidade",BigDecimal.ONE);l.put("custo",BigDecimal.TEN);l.put("venda",BigDecimal.valueOf(i*50));linhas.add(l);
  }
  try(var entrada=getClass().getResourceAsStream("/reports/movimento_diario.jrxml")){
   assertNotNull(entrada);
   var relatorio=net.sf.jasperreports.engine.JasperCompileManager.compileReport(entrada);
   var print=net.sf.jasperreports.engine.JasperFillManager.fillReport(relatorio,new HashMap<>(Map.of("NOME_EMPRESA","TESTE_MVP","PERIODO","14/11/2026","TOTAL_VENDA",new BigDecimal("150.00"),net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE,java.util.Locale.forLanguageTag("pt-BR"))),new net.sf.jasperreports.engine.data.JRMapCollectionDataSource(new ArrayList<Map<String,?>>(linhas)));
   var textos=new ArrayList<String>();for(var pagina:print.getPages())for(var elemento:pagina.getElements())if(elemento instanceof net.sf.jasperreports.engine.JRPrintText texto)textos.add(texto.getFullText());
   assertEquals(2,textos.stream().filter(t->t.equals("Subtotal do grupo:")).count());
   assertTrue(textos.contains("50,00"));assertTrue(textos.contains("100,00"));assertTrue(textos.contains("150,00"));
  }
 }
 @Test void preencheEstadoVazioESinteticoSemInventarCustos() throws Exception {
  try(var entrada=getClass().getResourceAsStream("/reports/movimento_diario.jrxml")){
   var relatorio=net.sf.jasperreports.engine.JasperCompileManager.compileReport(entrada);
   Map<String,Object> linha=new HashMap<>();linha.put("numeroOS","TESTE_MVP_OCULTO");linha.put("descricao","Detalhe oculto");linha.put("data","14/11/2026");linha.put("grupo","14/11/2026");linha.put("chaveGrupo","2026-11-14");linha.put("quantidade",BigDecimal.ONE);linha.put("venda",new BigDecimal("25.00"));linha.put("custo",null);
   for(boolean vazio:List.of(true,false)){
    Map<String,Object> parametros=new HashMap<>();parametros.put("NOME_EMPRESA","TESTE_MVP");parametros.put("PERIODO","14/11/2026");parametros.put("SINTETICO",true);parametros.put(net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE,java.util.Locale.forLanguageTag("pt-BR"));parametros.put("TOTAL_VENDA",vazio?BigDecimal.ZERO:new BigDecimal("25.00"));
    List<Map<String,?>> dados=new ArrayList<>();if(!vazio)dados.add(linha);
    var print=net.sf.jasperreports.engine.JasperFillManager.fillReport(relatorio,parametros,new net.sf.jasperreports.engine.data.JRMapCollectionDataSource(dados));
    assertFalse(print.getPages().isEmpty());
    var textos=new ArrayList<String>();for(var pagina:print.getPages())for(var elemento:pagina.getElements())if(elemento instanceof net.sf.jasperreports.engine.JRPrintText texto)textos.add(texto.getFullText());
    assertFalse(textos.contains("TESTE_MVP_OCULTO"));assertFalse(textos.contains("Detalhe oculto"));
    assertFalse(textos.contains("null"));
    if(vazio)assertTrue(textos.contains("Nenhuma movimentação encontrada para os filtros selecionados."));
    if(!vazio){assertTrue(textos.contains("25,00"));assertTrue(textos.contains("Subtotal do grupo:"));}
   }
  }
 }
}
