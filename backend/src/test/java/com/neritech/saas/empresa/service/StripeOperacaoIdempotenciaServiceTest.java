package com.neritech.saas.empresa.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StripeOperacaoIdempotenciaServiceTest {
    @Mock JdbcTemplate jdbc;
    @InjectMocks StripeOperacaoIdempotenciaService service;

    @Test
    void persistsAndReturnsTheSameKeyForRetries() {
        when(jdbc.query(anyString(), any(ResultSetExtractor.class), eq(9L))).thenReturn(null);
        when(jdbc.update(anyString(), any(), eq(9L))).thenReturn(1);

        String key = service.reservar(9L, StripeOperacaoIdempotenciaService.Operacao.CANCELAR);

        assertThat(java.util.UUID.fromString(key)).isNotNull();
        verify(jdbc).update(eq("UPDATE assinaturas_empresas SET chave_idempotencia_cancelamento = ?, chave_idempotencia_reativacao = NULL WHERE id = ?"), eq(key), eq(9L));
    }

    @Test
    void reusesAnExistingRetryKeyInsteadOfIssuingANewMutation() {
        when(jdbc.query(anyString(), any(ResultSetExtractor.class), eq(9L))).thenReturn("stored-key");

        assertThat(service.reservar(9L, StripeOperacaoIdempotenciaService.Operacao.REATIVAR)).isEqualTo("stored-key");
        verify(jdbc, never()).update(anyString(), any(), any());
    }
}
