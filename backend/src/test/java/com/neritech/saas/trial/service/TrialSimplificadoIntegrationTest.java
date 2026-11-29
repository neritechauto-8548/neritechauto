package com.neritech.saas.trial.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.service.StripeTrialService;
import com.neritech.saas.gestaoUsuarios.dto.LoginRequest;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.dto.ResetPasswordRequest;
import com.neritech.saas.gestaoUsuarios.service.AuthService;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.trial.dto.TrialRegisterRequest;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.AfterEach;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;
import java.util.Map;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@TestPropertySource(properties = {
        "trial.legal.version=qa-v1",
        "trial.legal.terms-url=https://neritech.test/termos",
        "trial.legal.privacy-url=https://neritech.test/privacidade",
        "neritech.identidade.hmac-chave=chave-local-exclusiva-de-testes-qa",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
})
class TrialSimplificadoIntegrationTest extends AbstractIntegrationTest {
    @Autowired TrialService trial;
    @Autowired PlanoAssinaturaRepository planos;
    @Autowired UsuarioRepository usuarios;
    @Autowired FuncionarioRepository funcionarios;
    @Autowired EmpresaRepository empresas;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired PasswordEncoder senhas;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockBean EmailService email;
    @MockBean StripeTrialService stripe;

    @AfterEach
    void limparEscopoDoUsuarioAtivado() {
        TenantContext.clear();
    }

    @ParameterizedTest
    @CsvSource(value = {
        "529.982.247-25|52998224725|8533334444",
        "11.222.333/0001-81||85987654321"
    }, delimiter = '|')
    void provisionaContaEFuncionarioDepoisDeConfirmarEmail(String documento, String cpfEsperado, String telefone)
            throws Exception {
        var plano = planos.findByAtivoTrue().stream().filter(p -> Integer.valueOf(2).equals(p.getNivel()))
                .findFirst().orElseThrow();
        when(stripe.planoConfigurado()).thenReturn(Optional.of(plano));
        LocalDateTime fim = LocalDateTime.now().plusDays(14);
        var inicio = fim.minusDays(14);
        when(stripe.iniciar(any(), eq(plano.getId()))).thenReturn(new StripeTrialService.Periodo(plano.getNome(), inicio, fim));
        when(email.isPasswordResetConfigured()).thenReturn(true);

        var pedido = new TrialRegisterRequest();
        pedido.setNomeEmpresa("  Oficina   QA  ");
        pedido.setNomeCompleto("Responsável QA");
        pedido.setEmail(UUID.randomUUID() + "@neritech.test");
        pedido.setTelefone(telefone);
        pedido.setCnpjOuCpf(documento);
        pedido.setAceiteLegal(true);
        pedido.setVersaoLegal("qa-v1");
        var pendente = trial.registerTrial(pedido, "127.0.0.1");
        assertThatThrownBy(() -> trial.concluirCadastro(pendente.getPendingId()))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(usuarios.existsByEmailIgnoreCase(pedido.getEmail())).isFalse();

        var codigo = ArgumentCaptor.forClass(String.class);
        verify(email).sendTrialVerificationCode(eq(pedido.getEmail()), codigo.capture());
        assertThat(trial.verificarCodigo(pendente.getPendingId(), "EMAIL", codigo.getValue()).isEmailVerificado()).isTrue();
        assertThat(trial.concluirCadastro(pendente.getPendingId()).isSuccess()).isTrue();

        var usuario = usuarios.findByEmailIgnoreCase(pedido.getEmail()).orElseThrow();
        var funcionario = funcionarios.findByEmpresaIdAndUsuarioId(usuario.getEmpresaId(), usuario.getId()).orElseThrow();
        assertThat(funcionario.getCpf()).isEqualTo(cpfEsperado);
        assertThat(funcionario.getNomeCompleto()).isEqualTo(pedido.getNomeCompleto());
        var empresa = empresas.findById(usuario.getEmpresaId()).orElseThrow();
        assertThat(empresa.getNomeFantasia()).isEqualTo("Oficina QA");
        assertThat(empresa.getRazaoSocial()).isNull();
        verify(stripe).iniciar(any(), eq(plano.getId()));
        var token = ArgumentCaptor.forClass(String.class);
        verify(email).sendTrialActivation(eq(pedido.getEmail()), eq(pedido.getNomeCompleto()), eq("Oficina QA"),
                eq(plano.getNome()), eq(inicio.toLocalDate()), eq(fim.toLocalDate()), token.capture());
        String persistido = jdbc.queryForObject("SELECT token FROM tokens_recuperacao_senha WHERE usuario_id = ?",
                String.class, usuario.getId());
        assertThat(persistido).matches("[0-9a-f]{64}").isNotEqualTo(token.getValue());
        String senha = "Oficina$QA46-segura";
        var ativacao = new ResetPasswordRequest(token.getValue(), senha);
        auth.resetPassword(ativacao);
        var ativado = usuarios.findByEmailIgnoreCase(pedido.getEmail()).orElseThrow();
        assertThat(senhas.matches(senha, ativado.getSenha())).isTrue();
        assertThatThrownBy(() -> auth.resetPassword(ativacao)).isInstanceOf(IllegalStateException.class);
        TenantContext.clear();

        String acesso = auth.login(new LoginRequest(pedido.getEmail(), senha, "127.0.0.1", "QA")).getAccessToken();
        TenantContext.clear();
        String documentoNormalizado = documento.replaceAll("\\D", "");
        assertThat(empresa.getCnpj()).isEqualTo(documentoNormalizado);
        mvc.perform(get("/v1/empresas/{id}", empresa.getId()).header("Authorization", "Bearer " + acesso))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.cnpj").value(documentoNormalizado));

        if (cpfEsperado != null) {
            var cpfInvalido = Map.of("nomeFantasia", "Oficina QA", "razaoSocial", "Responsável QA",
                    "tipoEmpresa", "MECANICA", "cnpj", "111.111.111-11");
            mvc.perform(put("/v1/empresas/{id}/dados-gerais", empresa.getId())
                    .header("Authorization", "Bearer " + acesso).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("versao", empresa.getVersao(), "empresa", cpfInvalido))))
                    .andExpect(status().isBadRequest());

            jdbc.update("UPDATE empresa SET cnpj = NULL WHERE id = ?", empresa.getId());
            mvc.perform(get("/v1/empresas/{id}", empresa.getId()).header("Authorization", "Bearer " + acesso))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.cnpj").value(documentoNormalizado));
        }

        var dadosEditados = Map.of("nomeFantasia", "Oficina QA editada", "razaoSocial", "Responsável QA",
                "tipoEmpresa", "MECANICA", "cnpj", documento);
        mvc.perform(put("/v1/empresas/{id}/dados-gerais", empresa.getId())
                .header("Authorization", "Bearer " + acesso).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("versao", empresa.getVersao(), "empresa", dadosEditados))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.empresa.nomeFantasia").value("Oficina QA editada"))
                .andExpect(jsonPath("$.data.empresa.cnpj").value(documentoNormalizado));
        assertThat(empresas.findById(empresa.getId()).orElseThrow().getCnpj()).isEqualTo(documentoNormalizado);

        pedido.setEmail(UUID.randomUUID() + "@neritech.test");
        assertThatThrownBy(() -> trial.registerTrial(pedido, "127.0.0.1"))
                .isInstanceOf(ResponseStatusException.class);
    }
}
