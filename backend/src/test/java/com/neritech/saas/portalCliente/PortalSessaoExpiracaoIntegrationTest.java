package com.neritech.saas.portalCliente;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.portalCliente.auth.PortalTokens;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-test-only-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "neritech.portal.sessao.inatividade-segundos=300",
        "neritech.portal.sessao.absoluta-segundos=600"
})
class PortalSessaoExpiracaoIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired @org.springframework.beans.factory.annotation.Qualifier("portalPasswordEncoder") PasswordEncoder senhaPortal;
    @Autowired PortalTokens tokens;

    @Test
    void expiraPorInatividadeEPorPrazoAbsolutoIndependente() throws Exception {
        String email = "sessao-expiracao-" + UUID.randomUUID().toString().replace("-", "") + "@example.invalid";
        String senha = "frase de acesso segura para expiração 2026";
        jdbc.update("""
                INSERT INTO contas_portal (email_normalizado, nome, senha_hash, estado, email_verificado_em)
                VALUES (?, 'Cliente expiração QA', ?, 'ATIVA', CURRENT_TIMESTAMP)
                """, email, senhaPortal.encode(senha));

        String credencialInatividade = login(email, senha);
        String digestInatividade = tokens.digest(credencialInatividade);
        jdbc.update("""
                UPDATE sessoes_portal
                SET criada_em = CURRENT_TIMESTAMP - INTERVAL '20 minutes',
                    ultimo_acesso_em = CURRENT_TIMESTAMP - INTERVAL '301 seconds',
                    expira_em = CURRENT_TIMESTAMP + INTERVAL '10 minutes'
                WHERE credencial_digest = ?
                """, digestInatividade);
        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credencialInatividade))
                .andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("SELECT expira_em > CURRENT_TIMESTAMP FROM sessoes_portal WHERE credencial_digest=?",
                Boolean.class, digestInatividade)).isTrue();
        assertThat(jdbc.queryForObject("SELECT ultimo_acesso_em < CURRENT_TIMESTAMP - INTERVAL '300 seconds' FROM sessoes_portal WHERE credencial_digest=?",
                Boolean.class, digestInatividade)).isTrue();

        String credencialAbsoluta = login(email, senha);
        String digestAbsoluto = tokens.digest(credencialAbsoluta);
        jdbc.update("""
                UPDATE sessoes_portal
                SET criada_em = CURRENT_TIMESTAMP - INTERVAL '20 minutes',
                    ultimo_acesso_em = CURRENT_TIMESTAMP,
                    expira_em = CURRENT_TIMESTAMP - INTERVAL '1 second'
                WHERE credencial_digest = ?
                """, digestAbsoluto);
        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credencialAbsoluta))
                .andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("SELECT ultimo_acesso_em > CURRENT_TIMESTAMP - INTERVAL '300 seconds' FROM sessoes_portal WHERE credencial_digest=?",
                Boolean.class, digestAbsoluto)).isTrue();
        assertThat(jdbc.queryForObject("SELECT expira_em <= CURRENT_TIMESTAMP FROM sessoes_portal WHERE credencial_digest=?",
                Boolean.class, digestAbsoluto)).isTrue();
        assertThat(jdbc.queryForObject("SELECT revogada_em IS NULL FROM sessoes_portal WHERE credencial_digest=?",
                Boolean.class, digestAbsoluto)).isTrue();
    }

    private String login(String email, String senha) throws Exception {
        var result = mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "senha", senha))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).path("credencial").asText();
    }
}
