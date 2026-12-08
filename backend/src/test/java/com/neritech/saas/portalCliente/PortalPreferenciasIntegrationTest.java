package com.neritech.saas.portalCliente;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.neritech.saas.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-preferencias-test-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "neritech.portal.url-base=https://portal.test.invalid"
})
class PortalPreferenciasIntegrationTest extends AbstractIntegrationTest {
    private static final List<String> FINALIDADES = List.of(
            "AGENDAMENTO", "ORCAMENTO", "SERVICO", "RETIRADA", "MANUTENCAO");
    private static final List<String> CANAIS = List.of("PORTAL", "EMAIL");
    private static final String SENHA = "senha segura para preferências portal 2026";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired @org.springframework.beans.factory.annotation.Qualifier("portalPasswordEncoder") PasswordEncoder senhaPortal;

    @Test
    void retornaPadraoAtualizaDezPreferenciasERejeitaVersaoDesatualizada() throws Exception {
        mvc.perform(get("/v1/portal/preferencias")).andExpect(status().isUnauthorized());
        ContaTeste cliente = conta("preferencias-padrao");
        String credencial = login(cliente.email());

        JsonNode padrao = json.readTree(mvc.perform(get("/v1/portal/preferencias")
                        .header("Authorization", "Bearer " + credencial))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(padrao.path("versao").asInt()).isZero();
        assertThat(padrao.path("itens").size()).isEqualTo(10);
        assertThat(padrao.path("itens").findValuesAsText("habilitada")).containsOnly("true");

        ObjectNode alteracoes = pedido(0, true);
        ((ObjectNode) alteracoes.withArray("itens").get(0)).put("habilitada", false);
        ((ObjectNode) alteracoes.withArray("itens").get(3)).put("habilitada", false);
        JsonNode salva = json.readTree(mvc.perform(patch("/v1/portal/preferencias")
                        .header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(alteracoes)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(salva.path("versao").asInt()).isEqualTo(1);
        assertThat(salva.path("itens").size()).isEqualTo(10);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?",
                Integer.class, cliente.id())).isEqualTo(10);
        assertThat(jdbc.queryForObject("SELECT count(DISTINCT versao) FROM public.preferencias_portal WHERE conta_id=?",
                Integer.class, cliente.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.auditoria_portal
                WHERE conta_id=? AND acao='PREFERENCIAS_ALTERADAS'
                """, Integer.class, cliente.id())).isEqualTo(1);

        mvc.perform(patch("/v1/portal/preferencias").header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(pedido(0, true))))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT count(DISTINCT versao) FROM public.preferencias_portal WHERE conta_id=?",
                Integer.class, cliente.id())).isEqualTo(1);
    }

    @Test
    void rejeitaConjuntoParcialDuplicadoEPropriedadesNaoContratadasSemPersistir() throws Exception {
        ContaTeste cliente = conta("preferencias-validacao");
        String credencial = login(cliente.email());
        ObjectNode parcial = pedido(0, true);
        ((ArrayNode) parcial.get("itens")).remove(9);
        enviar(credencial, parcial, 422);

        ObjectNode duplicada = pedido(0, true);
        ArrayNode itensDuplicados = duplicada.withArray("itens");
        itensDuplicados.set(9, itensDuplicados.get(0).deepCopy());
        enviar(credencial, duplicada, 422);

        ObjectNode campoExtra = pedido(0, true);
        campoExtra.put("seguranca", false);
        enviar(credencial, campoExtra, 422);

        ObjectNode finalidadeInvalida = pedido(0, true);
        ((ObjectNode) finalidadeInvalida.withArray("itens").get(0)).put("finalidade", "MARKETING");
        enviar(credencial, finalidadeInvalida, 422);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?",
                Integer.class, cliente.id())).isZero();
    }

    @Test
    void isolaContasESerializaAtualizacoesConcorrentesPorVersao() throws Exception {
        String emailA = email("preferencias-concorrencia-a");
        long contaA = criarConta(emailA);
        String credencialA1 = login(emailA);
        String credencialA2 = login(emailA);
        var executor = Executors.newFixedThreadPool(2);
        var inicio = new CountDownLatch(1);
        try {
            var primeira = executor.submit(() -> atualizarConcorrente(credencialA1, pedido(0, false), inicio));
            var segunda = executor.submit(() -> atualizarConcorrente(credencialA2, pedido(0, true), inicio));
            inicio.countDown();
            assertThat(List.of(primeira.get(20, TimeUnit.SECONDS), segunda.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        } finally {
            executor.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?", Integer.class, contaA))
                .isEqualTo(10);
        assertThat(jdbc.queryForObject("SELECT count(DISTINCT versao) FROM public.preferencias_portal WHERE conta_id=?",
                Integer.class, contaA)).isEqualTo(1);

        ContaTeste clienteB = conta("preferencias-concorrencia-b");
        String credencialB = login(clienteB.email());
        JsonNode preferenciasB = json.readTree(mvc.perform(get("/v1/portal/preferencias")
                        .header("Authorization", "Bearer " + credencialB))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(preferenciasB.path("versao").asInt()).isZero();
        assertThat(preferenciasB.path("itens").findValuesAsText("habilitada")).containsOnly("true");
    }

    private int atualizarConcorrente(String credencial, JsonNode pedido, CountDownLatch inicio) throws Exception {
        if (!inicio.await(10, TimeUnit.SECONDS)) throw new AssertionError("Início concorrente não liberado.");
        return mvc.perform(patch("/v1/portal/preferencias").header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(pedido)))
                .andReturn().getResponse().getStatus();
    }

    private void enviar(String credencial, JsonNode pedido, int status) throws Exception {
        mvc.perform(patch("/v1/portal/preferencias").header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(pedido)))
                .andExpect(status().is(status));
    }

    private ObjectNode pedido(int versao, boolean habilitada) {
        ObjectNode raiz = json.createObjectNode();
        raiz.put("versao", versao);
        ArrayNode itens = raiz.putArray("itens");
        for (String finalidade : FINALIDADES) {
            for (String canal : CANAIS) {
                ObjectNode item = itens.addObject();
                item.put("finalidade", finalidade);
                item.put("canal", canal);
                item.put("habilitada", habilitada);
            }
        }
        return raiz;
    }

    private String login(String email) throws Exception {
        MvcResult resultado = mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsBytes(java.util.Map.of("email", email, "senha", SENHA))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(resultado.getResponse().getContentAsString()).path("credencial").asText();
    }

    private ContaTeste conta(String marcador) {
        String email = email(marcador);
        return new ContaTeste(criarConta(email), email);
    }

    private long criarConta(String email) {
        return jdbc.queryForObject("""
                INSERT INTO public.contas_portal
                    (email_normalizado, nome, senha_hash, estado, email_verificado_em)
                VALUES (?, 'Cliente preferências', ?, 'ATIVA', CURRENT_TIMESTAMP) RETURNING id
                """, Long.class, email, senhaPortal.encode(SENHA));
    }

    private String email(String marcador) {
        return marcador + "-" + UUID.randomUUID().toString().replace("-", "") + "@example.invalid";
    }

    private record ContaTeste(long id, String email) { }
}
