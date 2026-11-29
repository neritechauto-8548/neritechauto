package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.empresa.service.StripeAssinaturaService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@ExtendWith(MockitoExtension.class)
class BackofficeAssinaturaAdminServiceTest {
    @InjectMocks BackofficeAssinaturaAdminService service;
    @Mock JdbcTemplate banco;
    @Mock StripeAssinaturaService stripe;

    private final BackofficeIdentity administrador = new BackofficeIdentity(
            17L, "financeiro@neritech.test", "Financeiro", Set.of("FINANCEIRO"), Set.of("assinaturas.editar"));

    @Test
    void agendaCancelamentoStripeERegistraJustificativaNaAuditoriaDoBackoffice() throws Exception {
        when(banco.queryForObject(anyString(), eq(Long.class), eq(42L))).thenReturn(9L);

        service.cancelarAoFimDoPeriodo(42L, "Solicitação aprovada pelo financeiro.", administrador, "127.0.0.1", "Teste");

        verify(stripe).cancelarAdministrativamente(42L);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(contains("insert into auditoria_backoffice"), argumentos.capture());
        assertThat(argumentos.getValue()).containsExactly(17L, "AGENDAR_CANCELAMENTO_ASSINATURA", "42",
                "Solicitação aprovada pelo financeiro.", null, "Teste");
    }

    @Test
    void reverteCancelamentoUsandoFluxoCompartilhadoDoStripeEAudita() throws Exception {
        when(banco.queryForObject(anyString(), eq(Long.class), eq(42L))).thenReturn(9L);

        service.reativar(42L, "Cliente confirmou a continuidade do plano.", administrador, null, null);

        verify(stripe).reativarAdministrativamente(42L);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(contains("insert into auditoria_backoffice"), argumentos.capture());
        assertThat(argumentos.getValue()).containsExactly(17L, "REATIVAR_ASSINATURA", "42",
                "Cliente confirmou a continuidade do plano.", null, null);
    }

    @Test
    void recusaJustificativaCurtaSemConsultarStripeOuBanco() {
        assertThatThrownBy(() -> service.cancelarAoFimDoPeriodo(42L, "curto", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        verifyNoInteractions(banco, stripe);
    }

    @Test
    void recusaAdministradorSemPermissaoDeEdicaoDeAssinaturas() {
        BackofficeIdentity somenteLeitura = new BackofficeIdentity(
                18L, "auditoria@neritech.test", "Auditoria", Set.of("AUDITOR"), Set.of("assinaturas.visualizar"));

        assertThatThrownBy(() -> service.reativar(42L, "Solicitação aprovada pelo financeiro.", somenteLeitura, null, null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(banco, stripe);
    }

    @Test
    void recusaEmpresaSemAssinatura() {
        when(banco.queryForObject(anyString(), eq(Long.class), eq(42L)))
                .thenThrow(new EmptyResultDataAccessException(1));

        assertThatThrownBy(() -> service.reativar(42L, "Solicitação aprovada pelo financeiro.", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(NOT_FOUND));
    }
}
