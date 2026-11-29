package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class BackofficeUsuariosOficinaServiceTest {
    @InjectMocks BackofficeUsuariosOficinaService service;
    @Mock JdbcTemplate banco;

    @Test
    void rejeitaSituacaoInvalidaAntesDeConsultarDadosDasOficinas() {
        assertThatThrownBy(() -> service.listar(0, 25, "", "TODOS"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> org.assertj.core.api.Assertions.assertThat(((ResponseStatusException) error).getStatusCode().value()).isEqualTo(400));
        verifyNoInteractions(banco);
    }

    @Test
    void rejeitaPaginacaoExcessivaAntesDeConsultarDadosDasOficinas() {
        assertThatThrownBy(() -> service.listar(0, 101, "", null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> org.assertj.core.api.Assertions.assertThat(((ResponseStatusException) error).getStatusCode().value()).isEqualTo(400));
        verifyNoInteractions(banco);
    }
}
