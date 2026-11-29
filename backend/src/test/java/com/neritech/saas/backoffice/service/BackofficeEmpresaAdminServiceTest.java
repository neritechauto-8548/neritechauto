package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@ExtendWith(MockitoExtension.class)
class BackofficeEmpresaAdminServiceTest {
    @InjectMocks BackofficeEmpresaAdminService service;
    @Mock JdbcTemplate banco;

    private final BackofficeIdentity administrador = new BackofficeIdentity(
            7L, "admin@neritech.test", "Administração", Set.of("ADMINISTRADOR"), Set.of("empresas.editar"));

    @Test
    void bloqueiaEmpresaERegistraAdministradorJustificativaEOrigemNaAuditoria() {
        when(banco.queryForObject("select bloqueio_comercial_admin from empresa where id = ? for update",
                Boolean.class, 42L)).thenReturn(false);

        service.atualizarBloqueio(42L, true, "Solicitação confirmada pela equipe de suporte.",
                administrador, "127.0.0.1", "Playwright");

        verify(banco).update("update empresa set bloqueio_comercial_admin = ? where id = ?", true, 42L);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(contains("insert into auditoria_backoffice"), argumentos.capture());
        assertThat(argumentos.getValue()).containsExactly(7L, "BLOQUEAR_ACESSO_COMERCIAL", "42",
                "Solicitação confirmada pela equipe de suporte.", null, "Playwright");
    }

    @Test
    void rejeitaJustificativaCurtaAntesDeAcessarOBanco() {
        assertThatThrownBy(() -> service.atualizarBloqueio(42L, true, "motivo", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class, erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        verifyNoInteractions(banco);
    }

    @Test
    void retornaNaoEncontradaQuandoEmpresaNaoExiste() {
        when(banco.queryForObject("select bloqueio_comercial_admin from empresa where id = ? for update",
                Boolean.class, 42L)).thenThrow(new EmptyResultDataAccessException(1));

        assertThatThrownBy(() -> service.atualizarBloqueio(42L, true,
                "Solicitação confirmada pela equipe de suporte.", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class, erro -> assertThat(erro.getStatusCode()).isEqualTo(NOT_FOUND));
    }

    @Test
    void rejeitaAlteracaoDuplicadaSemAtualizarOuAuditar() {
        when(banco.queryForObject("select bloqueio_comercial_admin from empresa where id = ? for update",
                Boolean.class, 42L)).thenReturn(true);

        assertThatThrownBy(() -> service.atualizarBloqueio(42L, true,
                "Solicitação confirmada pela equipe de suporte.", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class, erro -> assertThat(erro.getStatusCode()).isEqualTo(CONFLICT));
        verify(banco).queryForObject("select bloqueio_comercial_admin from empresa where id = ? for update", Boolean.class, 42L);
        verifyNoMoreInteractions(banco);
    }
}
