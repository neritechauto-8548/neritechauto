package com.neritech.saas.portalCliente;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.portalCliente.auth.PortalTokens;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-test-only-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "neritech.portal.url-base=https://portal.test.invalid"
})
class PortalAlteracaoEmailIntegrationTest extends AbstractIntegrationTest {
    @LocalServerPort int serverPort;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired @org.springframework.beans.factory.annotation.Qualifier("portalPasswordEncoder") PasswordEncoder senhaPortal;
    @Autowired PortalTokens tokens;
    @Autowired DocumentoSegurancaService protecao;

    @Test
    void exigeReautenticacaoConfirmaEmailERevogaCredenciaisAnteriores() throws Exception {
        String senha = "frase segura atual para email 2026";
        String emailAtual = email("email-atual");
        String emailDestino = email("email-novo");
        String emailOcupado = email("email-ocupado");
        long contaId = criarConta(emailAtual, senha);
        criarConta(emailOcupado, "outra senha atual segura 2026");
        String sessaoUm = login(emailAtual, senha);
        String sessaoDois = login(emailAtual, senha);

        mvc.perform(post("/v1/portal/auth/alteracao-email/solicitar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("novoEmail", emailDestino, "senhaAtual", senha))))
                .andExpect(status().isUnauthorized());
        solicitar(sessaoUm, email("nao-autorizado"), "senha incorreta", 403);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tokens_conta_portal WHERE conta_id=? AND finalidade='ALTERACAO_EMAIL'",
                Integer.class, contaId)).isZero();

        solicitar(sessaoUm, emailAtual, senha, 422);
        solicitar(sessaoUm, emailOcupado, senha, 409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tokens_conta_portal WHERE conta_id=? AND finalidade='ALTERACAO_EMAIL'",
                Integer.class, contaId)).isZero();

        String destinoNormalizado = emailDestino.toUpperCase(java.util.Locale.ROOT);
        solicitar(sessaoUm, destinoNormalizado, senha, 202);
        assertThat(jdbc.queryForObject("SELECT email_normalizado FROM contas_portal WHERE id=?", String.class, contaId))
                .isEqualTo(emailAtual);

        String token = tokenEmail(contaId);
        assertThat(token).hasSize(43);
        String tokenDigest = tokens.digest(token);
        assertThat(jdbc.queryForObject("SELECT email_destino_normalizado FROM tokens_conta_portal WHERE token_digest=?",
                String.class, tokenDigest)).isEqualTo(emailDestino);
        String eventoConfirmacao = payloadEvento("CONFIRMACAO_EMAIL_PORTAL", emailDestino);
        assertThat(eventoConfirmacao).contains(token).contains("/confirmar-email#token=");
        assertThat(jdbc.queryForObject("SELECT payload_cifrado FROM outbox_portal WHERE tipo_evento='CONFIRMACAO_EMAIL_PORTAL' AND destinatario_digest=?",
                String.class, tokens.hmac("OUTBOX_DESTINATARIO", emailDestino))).doesNotContain(token);

        mvc.perform(post("/v1/portal/auth/alteracao-email/confirmar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT email_normalizado FROM contas_portal WHERE id=?", String.class, contaId))
                .isEqualTo(emailDestino);
        assertThat(jdbc.queryForObject("SELECT email_verificado_em IS NOT NULL FROM contas_portal WHERE id=?",
                Boolean.class, contaId)).isTrue();
        assertThat(jdbc.queryForObject("SELECT consumido_em IS NOT NULL FROM tokens_conta_portal WHERE token_digest=?",
                Boolean.class, tokenDigest)).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM sessoes_portal WHERE conta_id=? AND revogada_em IS NULL",
                Integer.class, contaId)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_portal WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=? AND estado='PENDENTE'",
                Integer.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAtual))).isEqualTo(1);
        String avisoAntigo = jdbc.queryForObject("SELECT payload_cifrado FROM outbox_portal WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?",
                String.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAtual));
        assertThat(avisoAntigo).doesNotContain(token);
        assertThat(protecao.decifrar(avisoAntigo)).contains(emailDestino).contains(emailAtual);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM auditoria_portal WHERE conta_id=? AND acao='EMAIL_ALTERADO' AND resultado='SUCESSO'",
                Integer.class, contaId)).isEqualTo(1);

        mvc.perform(post("/v1/portal/auth/alteracao-email/confirmar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().isGone());
        mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", emailAtual, "senha", senha))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", emailDestino, "senha", senha))))
                .andExpect(status().isOk());
        assertThat(sessoesRevogadas(sessaoUm, sessaoDois)).isTrue();
    }

    @Test
    void duasConfirmacoesConcorrentesDoMesmoEmailRespeitamIndiceUnico() throws Exception {
        String senhaA = "frase segura concorrente da conta A 2026";
        String senhaB = "frase segura concorrente da conta B 2026";
        String emailA = email("corrida-a");
        String emailB = email("corrida-b");
        String emailDestino = email("destino-concorrente");
        long contaA = criarConta(emailA, senhaA);
        long contaB = criarConta(emailB, senhaB);
        String sessaoA = login(emailA, senhaA);
        String sessaoB = login(emailB, senhaB);
        solicitar(sessaoA, emailDestino, senhaA, 202);
        solicitar(sessaoB, emailDestino, senhaB, 202);
        String tokenA = tokenEmail(contaA);
        String tokenB = tokenEmail(contaB);

        var executor = Executors.newFixedThreadPool(2);
        var start = new CountDownLatch(1);
        try {
            var primeira = executor.submit(() -> confirmarHttp(tokenA, start));
            var segunda = executor.submit(() -> confirmarHttp(tokenB, start));
            start.countDown();
            int statusA = primeira.get(30, TimeUnit.SECONDS);
            int statusB = segunda.get(30, TimeUnit.SECONDS);
            assertThat(java.util.List.of(statusA, statusB)).containsExactlyInAnyOrder(204, 409);
        } finally {
            executor.shutdownNow();
        }

        assertThat(jdbc.queryForObject("SELECT count(*) FROM contas_portal WHERE email_normalizado=?",
                Integer.class, emailDestino)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tokens_conta_portal WHERE finalidade='ALTERACAO_EMAIL' AND token_digest IN (?,?) AND consumido_em IS NOT NULL",
                Integer.class, tokens.digest(tokenA), tokens.digest(tokenB))).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM contas_portal WHERE id IN (?,?) AND email_normalizado=?",
                Integer.class, contaA, contaB, emailDestino)).isEqualTo(1);
    }

    private void solicitar(String credencial, String email, String senha, int status) throws Exception {
        mvc.perform(post("/v1/portal/auth/alteracao-email/solicitar")
                        .header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("novoEmail", email, "senhaAtual", senha))))
                .andExpect(status().is(status));
    }

    private int confirmarHttp(String token, CountDownLatch start) throws Exception {
        start.await(10, TimeUnit.SECONDS);
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + serverPort
                        + "/v1/portal/auth/alteracao-email/confirmar"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("token", token))))
                .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString()).statusCode();
    }

    private long criarConta(String email, String senha) {
        return jdbc.queryForObject("""
                INSERT INTO contas_portal (email_normalizado, nome, senha_hash, estado, email_verificado_em)
                VALUES (?, 'Cliente alteração e-mail', ?, 'ATIVA', CURRENT_TIMESTAMP) RETURNING id
                """, Long.class, email, senhaPortal.encode(senha));
    }

    private String login(String email, String senha) throws Exception {
        var response = mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "senha", senha))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("credencial").asText();
    }

    private String tokenEmail(long contaId) throws Exception {
        String cifrado = jdbc.queryForObject("""
                SELECT o.payload_cifrado FROM outbox_portal o
                JOIN tokens_conta_portal t ON o.chave_idempotencia=?
                WHERE t.conta_id=? AND t.finalidade='ALTERACAO_EMAIL'
                  AND t.consumido_em IS NULL AND t.revogado_em IS NULL
                  AND o.tipo_evento='CONFIRMACAO_EMAIL_PORTAL'
                ORDER BY t.id DESC LIMIT 1
                """, String.class, tokens.hmac("OUTBOX_IDEMPOTENCIA", "ALTERACAO_EMAIL:" +
                jdbc.queryForObject("SELECT id FROM tokens_conta_portal WHERE conta_id=? AND finalidade='ALTERACAO_EMAIL' ORDER BY id DESC LIMIT 1",
                        Long.class, contaId)), contaId);
        String url = json.readTree(protecao.decifrar(cifrado)).path("url").asText();
        return url.substring(url.lastIndexOf("#token=") + "#token=".length());
    }

    private String payloadEvento(String tipo, String email) throws Exception {
        String cifrado = jdbc.queryForObject("SELECT payload_cifrado FROM outbox_portal WHERE tipo_evento=? AND destinatario_digest=? ORDER BY id DESC LIMIT 1",
                String.class, tipo, tokens.hmac("OUTBOX_DESTINATARIO", email));
        return protecao.decifrar(cifrado);
    }

    private boolean sessoesRevogadas(String... credenciais) throws Exception {
        for (String credencial : credenciais) {
            String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(credencial.getBytes(StandardCharsets.UTF_8)));
            if (!Boolean.TRUE.equals(jdbc.queryForObject("SELECT revogada_em IS NOT NULL FROM sessoes_portal WHERE credencial_digest=?",
                    Boolean.class, digest))) return false;
        }
        return true;
    }

    private String email(String prefixo) {
        return prefixo + "-" + UUID.randomUUID().toString().replace("-", "") + "@example.invalid";
    }
}
