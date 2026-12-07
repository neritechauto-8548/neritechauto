package com.neritech.saas.portalCliente;

import com.neritech.saas.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.neritech.saas.portalCliente.auth.PortalAuthService;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-test-only-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
})
class PortalAuthIntegrationTest extends AbstractIntegrationTest {
    private static final String EMAIL = "cliente.portal.test@example.invalid";
    private static final String FRASE = "senha de teste com espaços 123";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired @org.springframework.beans.factory.annotation.Qualifier("portalPasswordEncoder")
    PasswordEncoder passwordEncoder;
    @Autowired PortalAuthService authService;

    @Test
    void loginMantemFraseComEspacosCriaSessaoOpacaELogoutRevogaSessao() throws Exception {
        criarConta(EMAIL, FRASE);

        var login = mvc.perform(post("/v1/portal/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL + "\",\"senha\":\"" + FRASE + "\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.sessao.conta.email").value(EMAIL))
                .andExpect(jsonPath("$.sessao.conta.nome").value("Cliente Portal QA"))
                .andExpect(jsonPath("$.sessao.oficinas").isArray())
                .andExpect(jsonPath("$.sessao.credencial").doesNotExist())
                .andReturn();

        String credential = readField(login.getResponse().getContentAsString(), "credencial");
        assertThat(credential).hasSize(43);
        String credentialDigest = java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256").digest(credential.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        assertThat(jdbc.queryForObject("select credencial_digest from sessoes_portal", String.class))
                .isEqualTo(credentialDigest);
        assertThat(authService.autenticar(credential)).isNotNull();

        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credential))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.conta.id").isNotEmpty())
                .andExpect(jsonPath("$.conta.senhaHash").doesNotExist());

        mvc.perform(post("/v1/portal/auth/logout").header("Authorization", "Bearer " + credential))
                .andExpect(status().isNoContent());
        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credential))
                .andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("select revogada_em is not null from sessoes_portal", Boolean.class)).isTrue();
    }

    @Test
    void credencialInvalidaPersisteContadoresMesmoComResposta401() throws Exception {
        criarConta(EMAIL, FRASE);

        mvc.perform(post("/v1/portal/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL + "\",\"senha\":\"incorreta\"}"))
                .andExpect(status().isUnauthorized());

        assertThat(jdbc.queryForObject("select sum(tentativas) from tentativas_portal where finalidade='LOGIN'",
                Integer.class)).isEqualTo(2);
        mvc.perform(get("/v1/portal/sessao"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginValidaFormatoSemRemoverEspacosDaSenha() throws Exception {
        mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sem-email\",\"senha\":\"x\"}"))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL + "\",\"senha\":\"\"}"))
                .andExpect(status().isUnprocessableEntity());
    }

    private void criarConta(String email, String password) {
        jdbc.update("delete from tentativas_portal where finalidade='LOGIN'");
        jdbc.update("delete from auditoria_portal");
        jdbc.update("delete from sessoes_portal");
        jdbc.update("delete from contas_portal");
        jdbc.update("insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em) "
                        + "values (?, 'Cliente Portal QA', ?, 'ATIVA', current_timestamp)",
                email, passwordEncoder.encode(password));
    }

    private String readField(String body, String path) throws Exception {
        return new com.fasterxml.jackson.databind.ObjectMapper().readTree(body).path(path).asText();
    }
}
