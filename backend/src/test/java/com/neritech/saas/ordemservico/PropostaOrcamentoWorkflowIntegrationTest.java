package com.neritech.saas.ordemservico;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
class PropostaOrcamentoWorkflowIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void propostaPublicaRegistraRespostaEConverteSomenteItensAprovadosUmaVez() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        long clienteA = cliente(empresaA, "Cliente QA Orçamento");
        long veiculoA = veiculo(empresaA, clienteA);
        long outroClienteA = cliente(empresaA, "Outro cliente QA Orçamento");
        long veiculoOutroClienteA = veiculo(empresaA, outroClienteA);
        long clienteB = cliente(empresaB, "Cliente QA Outra Empresa");
        long veiculoB = veiculo(empresaB, clienteB);
        String tokenA = login(empresaA, "orcamento-a-" + empresaA + "@qa.test");
        String tokenB = login(empresaB, "orcamento-b-" + empresaB + "@qa.test");

        var rejeicaoTamanho = mvc.perform(auth(post("/v1/propostas-orcamento"), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", clienteA, "veiculoId", veiculoA,
                                "problemaRelatado", "x".repeat(4001)))))
                .andExpect(status().isUnprocessableEntity()).andReturn();
        assertThat(rejeicaoTamanho.getResponse().getContentAsString()).contains("problemaRelatado");
        mvc.perform(auth(post("/v1/propostas-orcamento"), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", clienteA, "veiculoId", veiculoB,
                                "problemaRelatado", "Vínculo de outra empresa"))))
                .andExpect(status().isNotFound());
        mvc.perform(auth(post("/v1/propostas-orcamento"), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", clienteA, "veiculoId", veiculoOutroClienteA,
                                "problemaRelatado", "Veículo de outro cliente"))))
                .andExpect(status().isBadRequest());

        long propostaId = criarProposta(empresaA, tokenA, clienteA, veiculoA,
                "  Ruído ao frear e vibração.  ");
        mvc.perform(get("/v1/propostas-orcamento/{id}", propostaId))
                .andExpect(status().isForbidden());
        mvc.perform(auth(get("/v1/propostas-orcamento/{id}", propostaId), empresaB, tokenB))
                .andExpect(status().isNotFound());
        mvc.perform(auth(get("/v1/propostas-orcamento?page=0&size=20"), empresaB, tokenB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content.length()").value(0));
        mvc.perform(auth(patch("/v1/propostas-orcamento/{id}/diagnostico", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("problemaRelatado", "x".repeat(4001)))))
                .andExpect(status().isUnprocessableEntity());

        long rascunhoVazio = criarProposta(empresaA, tokenA, clienteA, veiculoA, "");
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/enviar", rascunhoVazio), empresaA, tokenA))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(delete("/v1/propostas-orcamento/{id}", rascunhoVazio), empresaA, tokenA))
                .andExpect(status().isNoContent());

        var negativo = mvc.perform(auth(post("/v1/propostas-orcamento/{id}/itens", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(item("SERVICO", "Tempo inválido", "1", "10", "0", -1, null))))
                .andExpect(status().isUnprocessableEntity()).andReturn();
        assertThat(negativo.getResponse().getContentAsString()).contains("tempoPrevistoMinutos");
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/itens", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(item("SERVICO", "Desconto fora do limite", "1", "10", "101", 1, null))))
                .andExpect(status().isUnprocessableEntity());

        long servicoId = adicionarItem(empresaA, tokenA, propostaId,
                item("SERVICO", "Troca de pastilhas", "2", "125.00", "10", 30, null));
        long pecaRejeitadaId = adicionarItem(empresaA, tokenA, propostaId,
                item("PECA", "Pastilhas de freio", "1", "50.00", "0", null, servicoId));
        mvc.perform(auth(patch("/v1/propostas-orcamento/{id}/itens/{itemId}", propostaId, servicoId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("quantidade", BigDecimal.ONE, "descontoPercentual", BigDecimal.ZERO,
                                "descontoValor", BigDecimal.ZERO, "tempoPrevistoMinutos", -1))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(auth(delete("/v1/propostas-orcamento/{id}/itens/{itemId}", propostaId, servicoId), empresaA, tokenA))
                .andExpect(status().isBadRequest());
        var servicoComPai = item("SERVICO", "Serviço filho inválido", "1", "10", "0", 10, 999L);
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/itens", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(servicoComPai)))
                .andExpect(status().isBadRequest());

        long produtoCatalogoId = criarProdutoCatalogo(empresaA, "Material avulso CT-ORC-035");
        jdbc.update("insert into estoques (empresa_id, produto_id, quantidade_atual, status, data_cadastro) "
                + "values (?, ?, 12.00, 'ATIVO', now())", empresaA, produtoCatalogoId);
        long pecaAprovadaId = adicionarItem(empresaA, tokenA, propostaId,
                Map.of("tipoItem", "PECA", "produtoId", produtoCatalogoId, "descricao", "Material avulso CT-ORC-035",
                        "quantidade", new BigDecimal("1"), "descontoPercentual", BigDecimal.ZERO,
                        "descontoValor", BigDecimal.ZERO, "temporario", false));
        mvc.perform(auth(get("/v1/propostas-orcamento/{id}", propostaId), empresaA, tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.problemaRelatado").value("Ruído ao frear e vibração."))
                .andExpect(jsonPath("$.data.totalServicos").value(225.0))
                .andExpect(jsonPath("$.data.totalPecas").value(70.0))
                .andExpect(jsonPath("$.data.totalDesconto").value(25.0))
                .andExpect(jsonPath("$.data.valorTotal").value(295.0));

        long propostaExpirada = criarProposta(empresaA, tokenA, clienteA, veiculoA, "Teste de expiração");
        adicionarItem(empresaA, tokenA, propostaExpirada,
                item("SERVICO", "Serviço para expiração", "1", "5", "0", 1, null));
        String tokenExpirado = enviar(empresaA, tokenA, propostaExpirada);
        jdbc.update("update propostas_orcamento set token_expira_em = now() - interval '1 minute' where id = ? and empresa_id = ?",
                propostaExpirada, empresaA);
        assertThat(jdbc.queryForObject("select token_expira_em from propostas_orcamento where id = ?", LocalDateTime.class,
                propostaExpirada)).isBefore(LocalDateTime.now());
        mvc.perform(get("/v1/propostas-orcamento/publico/{token}", tokenExpirado))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id = ?", String.class, propostaExpirada))
                .isEqualTo("ENVIADO");
        var expirados = mvc.perform(auth(get("/v1/propostas-orcamento?status=EXPIRADO&page=0&size=20"), empresaA, tokenA))
                .andExpect(status().isOk()).andReturn();
        String corpoExpirados = expirados.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(corpoExpirados).as("listagem de expirados deve incluir a proposta vencida: %s", corpoExpirados)
                .contains("\"id\":" + propostaExpirada).contains("\"status\":\"EXPIRADO\"");
        mvc.perform(auth(get("/v1/propostas-orcamento?status=ENVIADO&page=0&size=20"), empresaA, tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[?(@.id == " + propostaExpirada + ")]").isEmpty());

        var pdf = mvc.perform(auth(get("/v1/propostas-orcamento/{id}/pdf", propostaId), empresaA, tokenA))
                .andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF)).andReturn();
        assertThat(new String(pdf.getResponse().getContentAsByteArray(), 0, 4, StandardCharsets.US_ASCII)).isEqualTo("%PDF");

        String tokenPublico = enviar(empresaA, tokenA, propostaId);
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/enviar", propostaId), empresaA, tokenA))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(patch("/v1/propostas-orcamento/{id}/diagnostico", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("problemaRelatado", "alteração após envio"))))
                .andExpect(status().isBadRequest());
        String hashToken = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(tokenPublico.getBytes(StandardCharsets.UTF_8)));
        assertThat(jdbc.queryForObject("select token_cliente_hash from propostas_orcamento where id = ?", String.class, propostaId))
                .isEqualTo(hashToken).isNotEqualTo(tokenPublico);
        assertThat(jdbc.queryForObject("select token_expira_em > now() from propostas_orcamento where id = ?", Boolean.class, propostaId))
                .isTrue();
        mvc.perform(get("/v1/propostas-orcamento/publico/{token}", tokenPublico))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("ENVIADO"))
                .andExpect(jsonPath("$.data.documentoCliente").doesNotExist());
        mvc.perform(get("/v1/propostas-orcamento/publico/{token}", "invalido"))
                .andExpect(status().isNotFound());

        var itensResposta = List.of(
                Map.of("itemId", servicoId, "aprovado", true),
                Map.of("itemId", pecaRejeitadaId, "aprovado", false, "motivo", "Cliente já possui a peça."),
                Map.of("itemId", pecaAprovadaId, "aprovado", true));
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenPublico)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "529.982.247-25",
                                "itens", List.of(Map.of("itemId", servicoId, "aprovado", true))))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenPublico)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "111.111.111-11", "itens", itensResposta))))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id = ?", String.class, propostaId))
                .isEqualTo("ENVIADO");

        var paiRejeitado = List.of(
                Map.of("itemId", servicoId, "aprovado", false),
                Map.of("itemId", pecaRejeitadaId, "aprovado", true),
                Map.of("itemId", pecaAprovadaId, "aprovado", true));
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenPublico)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "529.982.247-25", "itens", paiRejeitado))))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id = ?", String.class, propostaId))
                .isEqualTo("ENVIADO");

        var respostaValida = List.of(
                Map.of("itemId", servicoId, "aprovado", true),
                Map.of("itemId", pecaRejeitadaId, "aprovado", false, "motivo", "Cliente já possui a peça."),
                Map.of("itemId", pecaAprovadaId, "aprovado", true));
        var respostaPublica = mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenPublico)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", " Cliente QA ", "documento", "529.982.247-25", "itens", respostaValida))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APROVADO")).andReturn();
        JsonNode itensDaResposta = json.readTree(respostaPublica.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("itens");
        assertThat(java.util.stream.StreamSupport.stream(itensDaResposta.spliterator(), false)
                .anyMatch(i -> i.path("id").asLong() == pecaRejeitadaId
                        && "REJEITADO".equals(i.path("respostaCliente").asText()))).isTrue();
        assertThat(jdbc.queryForMap("select status, aprovado_por_cliente, documento_cliente, data_resposta from propostas_orcamento where id = ?", propostaId))
                .containsEntry("status", "APROVADO")
                .containsEntry("aprovado_por_cliente", "Cliente QA")
                .containsEntry("documento_cliente", "52998224725");
        assertThat(jdbc.queryForObject("select resultado from propostas_orcamento_respostas_publicas where proposta_id=?",
                String.class, propostaId)).isEqualTo("PARCIALMENTE_APROVADO");
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_respostas_publicas where proposta_id=?",
                Integer.class, propostaId)).isEqualTo(1);
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenPublico)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "529.982.247-25", "itens", respostaValida))))
                .andExpect(status().isBadRequest());

        LocalDate hoje = LocalDate.now();
        String dadosEntradaInvalida = json.writeValueAsString(Map.of("dataEntrada", hoje.plusDays(1),
                "previsaoSaida", hoje, "quilometragemEntrada", 120000));
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/finalizar", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(dadosEntradaInvalida))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/finalizar", propostaId), empresaA, tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataEntrada", hoje, "previsaoSaida", hoje.plusDays(2),
                                "quilometragemEntrada", -1))))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where problema_relatado like '%ORC-%'", Integer.class))
                .isZero();

        String dadosEntrada = json.writeValueAsString(Map.of("dataEntrada", hoje,
                "previsaoSaida", hoje.plusDays(2), "quilometragemEntrada", 120000));
        int movimentosAntesDaConversao = jdbc.queryForObject(
                "select count(*) from movimentacoes_estoque where empresa_id = ?", Integer.class, empresaA);
        int titulosAntesDaConversao = jdbc.queryForObject(
                "select count(*) from fin_contas_receber where empresa_id = ?", Integer.class, empresaA);
        BigDecimal saldoProdutoAntesDaConversao = jdbc.queryForObject(
                "select coalesce(sum(quantidade_atual), 0) from estoques where empresa_id = ? and produto_id = ?",
                BigDecimal.class, empresaA, produtoCatalogoId);
        var iniciarConversao = new CountDownLatch(1);
        long osId;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var primeiraConversao = executor.submit(() -> {
                iniciarConversao.await();
                return finalizar(propostaId, empresaA, tokenA, dadosEntrada);
            });
            var segundaConversao = executor.submit(() -> {
                iniciarConversao.await();
                return finalizar(propostaId, empresaA, tokenA, dadosEntrada);
            });
            iniciarConversao.countDown();
            long primeiraOs = primeiraConversao.get(20, TimeUnit.SECONDS);
            long segundaOs = segundaConversao.get(20, TimeUnit.SECONDS);
            assertThat(segundaOs).isEqualTo(primeiraOs);
            osId = primeiraOs;
        }
        assertThat(jdbc.queryForMap("select empresa_id, cliente_id, veiculo_id, tipo_os, valor_servicos, valor_produtos, valor_desconto, valor_total, aprovado_cliente, metodo_aprovacao from ordens_servico where id = ?", osId))
                .containsEntry("empresa_id", empresaA)
                .containsEntry("cliente_id", clienteA)
                .containsEntry("veiculo_id", veiculoA)
                .containsEntry("tipo_os", "MANUTENCAO")
                .containsEntry("valor_servicos", new BigDecimal("225.00"))
                .containsEntry("valor_produtos", new BigDecimal("20.00"))
                .containsEntry("valor_desconto", new BigDecimal("0.00"))
                .containsEntry("valor_total", new BigDecimal("245.00"))
                .containsEntry("aprovado_cliente", true)
                .containsEntry("metodo_aprovacao", "APP");
        assertThat(jdbc.queryForObject("select data_aprovacao_cliente is not null from ordens_servico where id = ?", Boolean.class, osId))
                .isTrue();
        assertThat(jdbc.queryForObject("select count(*) from itens_os_servicos where ordem_servico_id = ?", Integer.class, osId))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from itens_os_produtos where ordem_servico_id = ?", Integer.class, osId))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from itens_os_produtos where ordem_servico_id = ? and descricao = 'Pastilhas de freio'", Integer.class, osId))
                .isZero();
        assertThat(jdbc.queryForMap("select valor_total, desconto_valor, valor_final from itens_os_servicos where ordem_servico_id = ?", osId))
                .containsEntry("valor_total", new BigDecimal("250.00"))
                .containsEntry("desconto_valor", new BigDecimal("25.00"))
                .containsEntry("valor_final", new BigDecimal("225.00"));
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id = ?", Integer.class, osId)).isEqualTo(1);
        long replayOs = finalizar(propostaId, empresaA, tokenA, dadosEntrada);
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id = ?", Integer.class, osId)).isEqualTo(1);
        assertThat(replayOs).isEqualTo(osId);
        assertThat(jdbc.queryForObject("select count(*) from movimentacoes_estoque where empresa_id = ?", Integer.class, empresaA))
                .isEqualTo(movimentosAntesDaConversao);
        assertThat(jdbc.queryForObject("select count(*) from fin_contas_receber where empresa_id = ?", Integer.class, empresaA))
                .isEqualTo(titulosAntesDaConversao);
        assertThat(jdbc.queryForObject(
                "select coalesce(sum(quantidade_atual), 0) from estoques where empresa_id = ? and produto_id = ?",
                BigDecimal.class, empresaA, produtoCatalogoId)).isEqualByComparingTo(saldoProdutoAntesDaConversao);
    }

    @Test
    void falhaIntermediariaReverteConversaoERecusaNaoAbreOrdem() throws Exception {
        long empresa = empresa("ROLLBACK");
        long cliente = cliente(empresa, "Cliente QA rollback orçamento");
        long veiculo = veiculo(empresa, cliente);
        String token = login(empresa, "orcamento-rollback-" + empresa + "@qa.test");
        LocalDate hoje = LocalDate.now();
        String entrada = json.writeValueAsString(Map.of("dataEntrada", hoje,
                "previsaoSaida", hoje.plusDays(2), "quilometragemEntrada", 50000));

        String marcadorFalha = "CT-ORC-034-falha-intermediaria";
        long propostaFalha = criarProposta(empresa, token, cliente, veiculo, marcadorFalha);
        long itemFalha = adicionarItem(empresa, token, propostaFalha,
                item("SERVICO", marcadorFalha, "1", "50.00", "0", 15, null));
        String tokenFalha = enviar(empresa, token, propostaFalha);
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenFalha)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "529.982.247-25",
                                "itens", List.of(Map.of("itemId", itemFalha, "aprovado", true))))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("APROVADO"));

        jdbc.execute("""
                CREATE OR REPLACE FUNCTION public.qa_ct_orc_034_fail_item() RETURNS trigger AS $$
                BEGIN
                  IF NEW.descricao = 'CT-ORC-034-falha-intermediaria' THEN
                    RAISE EXCEPTION 'falha sintética CT-ORC-034';
                  END IF;
                  RETURN NEW;
                END;
                $$ LANGUAGE plpgsql
                """);
        jdbc.execute("CREATE TRIGGER qa_ct_orc_034_fail_item BEFORE INSERT ON public.itens_os_servicos "
                + "FOR EACH ROW EXECUTE FUNCTION public.qa_ct_orc_034_fail_item()");
        try {
            mvc.perform(auth(post("/v1/propostas-orcamento/{id}/finalizar", propostaFalha), empresa, token)
                            .contentType(MediaType.APPLICATION_JSON).content(entrada))
                    .andExpect(status().isInternalServerError());
        } finally {
            jdbc.execute("DROP TRIGGER IF EXISTS qa_ct_orc_034_fail_item ON public.itens_os_servicos");
            jdbc.execute("DROP FUNCTION IF EXISTS public.qa_ct_orc_034_fail_item()");
        }
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id = ? and problema_relatado = ?",
                Integer.class, empresa, marcadorFalha)).isZero();
        assertThat(jdbc.queryForObject("select ordem_servico_id from propostas_orcamento where id = ?",
                Long.class, propostaFalha)).isNull();
        assertThat(jdbc.queryForObject("select count(*) from itens_os_servicos where descricao = ?",
                Integer.class, marcadorFalha)).isZero();

        String marcadorRecusa = "CT-ORC-036-proposta-recusada";
        long propostaRecusada = criarProposta(empresa, token, cliente, veiculo, marcadorRecusa);
        long itemRecusado = adicionarItem(empresa, token, propostaRecusada,
                item("SERVICO", marcadorRecusa, "1", "40.00", "0", 10, null));
        String tokenRecusado = enviar(empresa, token, propostaRecusada);
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenRecusado)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("nome", "Cliente QA", "documento", "529.982.247-25",
                                "itens", List.of(Map.of("itemId", itemRecusado, "aprovado", false,
                                        "motivo", "Não autorizo o serviço"))))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("REJEITADO"));
        mvc.perform(auth(post("/v1/propostas-orcamento/{id}/finalizar", propostaRecusada), empresa, token)
                        .contentType(MediaType.APPLICATION_JSON).content(entrada))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id = ? and problema_relatado = ?",
                Integer.class, empresa, marcadorRecusa)).isZero();
    }

    private long finalizar(long propostaId, long empresa, String token, String dadosEntrada) throws Exception {
        var response = mvc.perform(auth(post("/v1/propostas-orcamento/{id}/finalizar", propostaId), empresa, token)
                        .contentType(MediaType.APPLICATION_JSON).content(dadosEntrada))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ordemServicoId").isNumber())
                .andExpect(jsonPath("$.data.numeroOS").isNotEmpty()).andReturn();
        return json.readTree(response.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("ordemServicoId").asLong();
    }

    private long criarProposta(long empresa, String token, long cliente, long veiculo, String problema) throws Exception {
        var response = mvc.perform(auth(post("/v1/propostas-orcamento"), empresa, token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", cliente, "veiculoId", veiculo,
                                "problemaRelatado", problema))))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("data").path("id").asLong();
    }

    private long adicionarItem(long empresa, String token, long propostaId, Map<String, Object> item) throws Exception {
        var response = mvc.perform(auth(post("/v1/propostas-orcamento/{id}/itens", propostaId), empresa, token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(item)))
                .andExpect(status().isCreated()).andReturn();
        String corpoResposta = response.getResponse().getContentAsString(StandardCharsets.UTF_8);
        JsonNode proposta = json.readTree(corpoResposta).path("data");
        return java.util.stream.StreamSupport.stream(proposta.path("itens").spliterator(), false)
                .filter(i -> i.path("descricao").asText().equals(item.get("descricao")))
                .mapToLong(i -> i.path("id").asLong()).findFirst()
                .orElseThrow(() -> new AssertionError("Item não retornado no corpo da proposta: esperado="
                        + item.get("descricao") + ", resposta=" + corpoResposta));
    }

    private Map<String, Object> item(String tipo, String descricao, String quantidade, String valor,
                                      String desconto, Integer tempo, Long itemPai) {
        var item = new java.util.LinkedHashMap<String, Object>();
        item.put("tipoItem", tipo); item.put("descricao", descricao); item.put("quantidade", new BigDecimal(quantidade));
        item.put("valorUnitario", new BigDecimal(valor)); item.put("descontoPercentual", new BigDecimal(desconto));
        item.put("temporario", true); item.put("tempoPrevistoMinutos", tempo); item.put("itemPaiId", itemPai);
        return item;
    }

    private String enviar(long empresa, String token, long propostaId) throws Exception {
        var response = mvc.perform(auth(post("/v1/propostas-orcamento/{id}/enviar", propostaId), empresa, token))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("data").path("token").asText();
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder request, long empresa, String token) {
        return request.header("Authorization", "Bearer " + token).header("X-Tenant-Id", Long.toString(empresa));
    }

    private long empresa(String suffix) {
        long id = jdbc.queryForObject("""
                insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal)
                values (?, ?, ?, true, now(), false) returning id
                """, Long.class, suffix + "-" + Long.toString(System.nanoTime(), 36),
                "Empresa proposta " + suffix, "Empresa proposta " + suffix);
        comAssinaturaAtiva(jdbc, id);
        return id;
    }

    private long cliente(long empresa, String nome) {
        return jdbc.queryForObject("""
                insert into cliente (empresa_id, tipo_cliente, nome_completo, data_cadastro)
                values (?, 'PESSOA_FISICA', ?, now()) returning id
                """, Long.class, empresa, nome);
    }

    private long criarProdutoCatalogo(long empresa, String nome) {
        return jdbc.queryForObject("""
                insert into produtos
                    (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto,
                     disponivel_diagnostico, ativo, data_cadastro)
                values (?, ?, ?, 10.00, 20.00, 'PECA', false, true, now())
                returning id
                """, Long.class, empresa, "QA-" + Long.toString(System.nanoTime(), 36), nome);
    }

    private long veiculo(long empresa, long cliente) {
        String placa = "T" + Long.toString(System.nanoTime(), 36).toUpperCase().substring(0, 6);
        return jdbc.queryForObject("""
                insert into veiculos (empresa_id, cliente_id, placa, data_cadastro)
                values (?, ?, ?, now()) returning id
                """, Long.class, empresa, cliente, placa);
    }

    private String login(long empresa, String email) throws Exception {
        var grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comNome("ADMIN").comEmpresaId(empresa).build());
        var usuario = TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(grupo).build();
        usuario.setLogin(email.substring(0, email.indexOf('@')));
        usuarios.save(usuario);
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("accessToken").asText();
    }
}
