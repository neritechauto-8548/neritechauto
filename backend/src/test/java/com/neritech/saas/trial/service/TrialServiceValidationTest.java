package com.neritech.saas.trial.service;

import com.neritech.saas.trial.dto.TrialRegisterRequest;
import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.service.StripeTrialService;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrialServiceValidationTest {
    @InjectMocks TrialService service;
    @Mock StripeTrialService stripeTrial;
    @Mock UsuarioRepository usuarios;
    @Mock JdbcTemplate jdbc;
    @Mock DocumentoSegurancaService protecao;
    @Mock ElegibilidadeTesteService elegibilidade;
    @Mock EmailService email;
    @Mock SmsCodigoService sms;

    @BeforeEach
    void configurarDocumentosLegaisDeTeste() {
        ReflectionTestUtils.setField(service, "versaoLegalVigente", "termos-v1");
        ReflectionTestUtils.setField(service, "termosUrl", "https://neritech.test/termos");
        ReflectionTestUtils.setField(service, "privacidadeUrl", "https://neritech.test/privacidade");
    }

    @Test
    void rejectsInvalidCpfBeforeCallingEmailOrSmsProviders() {
        TrialRegisterRequest request = cadastroBase("PF");
        request.setCpfResponsavel("11111111111");

        assertThatThrownBy(() -> service.registerTrial(request, "127.0.0.1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("CPF");
    }

    @Test
    void rejectsInvalidCompanyCnpjBeforePersistingPendingSignup() {
        TrialRegisterRequest request = cadastroBase("PJ");
        request.setCpfResponsavel("52998224725");
        request.setCnpjOficina("11222333000100");

        assertThatThrownBy(() -> service.registerTrial(request, "127.0.0.1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("CNPJ");
    }

    @ParameterizedTest
    @CsvSource(value = {
        "529.982.247-25|52998224725||85 3333-4444",
        "11.222.333/0001-81||11222333000181|85 98765-4321"
    }, delimiter = '|')
    void iniciaComUmDocumentoSemSenhaOuPlanoNoFormulario(String documento, String cpf, String cnpj, String telefone) {
        TrialRegisterRequest request = new TrialRegisterRequest();
        request.setNomeEmpresa("Oficina Teste");
        request.setNomeCompleto("Pessoa Responsável");
        request.setEmail("responsavel@neritech.test");
        request.setTelefone(telefone);
        request.setCnpjOuCpf(documento);
        request.setVersaoLegal("termos-v1");
        request.setAceiteLegal(true);
        PlanoAssinatura plano = new PlanoAssinatura();
        plano.setId(2L);
        when(stripeTrial.planoConfigurado()).thenReturn(Optional.of(plano));
        when(email.isPasswordResetConfigured()).thenReturn(true);
        when(protecao.isConfigured()).thenReturn(true);

        var pendente = service.registerTrial(request, "127.0.0.1");

        assertThat(pendente.getPendingId()).isNotNull();
        assertThat(pendente.isEmailVerificado()).isFalse();
        verify(elegibilidade).verificar(new ElegibilidadeTesteService.Documentos(cpf, cnpj));
        verify(email).sendTrialVerificationCode(eq(request.getEmail()), anyString());
        verifyNoInteractions(sms);
    }

    private TrialRegisterRequest cadastroBase(String tipoPessoa) {
        TrialRegisterRequest request = new TrialRegisterRequest();
        request.setTipoPessoa(tipoPessoa);
        request.setNomeCompleto("Pessoa Responsável");
        request.setEmail("responsavel@neritech.test");
        request.setTelefone("8533334444");
        request.setCelular("85987654321");
        request.setNomeEmpresa("Oficina Teste");
        request.setCep("60000000");
        request.setSenha("Senha-forte-teste-2026");
        request.setPlanoId(1L);
        request.setVersaoLegal("termos-v1");
        request.setAceiteLegal(true);
        return request;
    }
}
