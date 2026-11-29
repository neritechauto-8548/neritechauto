package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.empresa.service.StripeWebhookService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeEventosStripeServiceTest {
    @InjectMocks BackofficeEventosStripeService service;
    @Mock JdbcTemplate banco;
    @Mock BackofficeStepUpService stepUp;
    @Mock StripeWebhookService webhook;
    private final BackofficeIdentity admin = new BackofficeIdentity(17, "finance@example.test", "Financeiro QA", Set.of("FINANCEIRO"), Set.of("assinaturas.editar"));

    @Test
    void rejeitaEventIdInvalidoAntesDeAcessarBancoEServicos() {
        assertThatThrownBy(() -> service.reprocessar("evt/../../other", "Justificativa de teste válida.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco, stepUp, webhook);
    }

    @Test
    void reprocessaSomenteFalhaEGravaAuditoriaDeSucesso() {
        when(banco.queryForObject(anyString(), eq(String.class), any(Object[].class))).thenReturn("FALHA");

        service.reprocessar("evt_QA123", "Retry autorizado após validar o estado da fatura.", "senha", "123456", admin);

        verify(stepUp).validar(17, "senha", "123456");
        verify(webhook).reprocessar("evt_QA123");
        verify(banco).update(anyString(), eq(17L), eq("evt_QA123"), eq("SUCESSO"), eq("Retry autorizado após validar o estado da fatura."));
    }

    @Test
    void falhaStripeRegistraTentativaEDevolveErroSanitizado() {
        when(banco.queryForObject(anyString(), eq(String.class), any(Object[].class))).thenReturn("FALHA");
        doThrow(new IllegalStateException("secret details from provider")).when(webhook).reprocessar("evt_QA123");

        assertThatThrownBy(() -> service.reprocessar("evt_QA123", "Retry autorizado após validar o estado da fatura.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("não confirmou o reprocessamento")
                .hasMessageNotContaining("secret details");
        verify(banco).update(anyString(), eq(17L), eq("evt_QA123"), eq("FALHA"), eq("Retry autorizado após validar o estado da fatura."));
    }
}
