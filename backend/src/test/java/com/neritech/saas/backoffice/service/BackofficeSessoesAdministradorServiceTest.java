package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeSessoesAdministradorServiceTest {
    @InjectMocks BackofficeSessoesAdministradorService service;
    @Mock JdbcTemplate banco;
    @Mock BackofficeStepUpService stepUp;
    private final BackofficeIdentity admin = new BackofficeIdentity(17, "admin@example.test", "Admin QA",
            Set.of("SUPERADMINISTRADOR"), Set.of("usuarios.visualizar", "usuarios.editar"));

    @Test
    void impedeRevogarASessaoDaPropriaConta() {
        assertThatThrownBy(() -> service.revogar(17, UUID.randomUUID(), "A sessão foi comprometida.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco, stepUp);
    }

    @Test
    void sessaoInexistenteNaoConsomeMfa() {
        when(banco.queryForObject(anyString(), any(org.springframework.jdbc.core.RowMapper.class), any(), any()))
                .thenThrow(new org.springframework.dao.EmptyResultDataAccessException(1));
        UUID sessao = UUID.randomUUID();

        assertThatThrownBy(() -> service.revogar(23, sessao, "A sessão foi comprometida.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(stepUp);
        verify(banco).queryForObject(anyString(), any(org.springframework.jdbc.core.RowMapper.class), eq(sessao), eq(23L));
    }

    @Test
    void exigeJustificativaAntesDeConsultarOuRevogar() {
        assertThatThrownBy(() -> service.revogar(23, UUID.randomUUID(), "curto", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco, stepUp);
    }
}
