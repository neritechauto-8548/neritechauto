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

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeFeatureFlagsServiceTest {
    @InjectMocks BackofficeFeatureFlagsService service;
    @Mock JdbcTemplate banco;
    private final BackofficeIdentity admin = new BackofficeIdentity(17, "admin@example.test", "Admin QA", Set.of("ADMINISTRADOR"), Set.of("administracao.editar"));

    @Test
    void rejeitaCodigoSemNamespaceAntesDeConsultarOBanco() {
        assertThatThrownBy(() -> service.criar("FeatureFlag", "Nova experiência", "Ativa uma nova tela administrativa para as oficinas.", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void rejeitaJustificativaCurtaSemAlterarOBanco() {
        assertThatThrownBy(() -> service.alterarEstado(4, 0, true, "teste", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void consultaFlagAusenteComoDesabilitadaPorPadrao() {
        when(banco.queryForObject(anyString(), eq(Boolean.class), any(Object[].class))).thenReturn(false);

        org.assertj.core.api.Assertions.assertThat(service.habilitada("catalogo.pesquisa" )).isFalse();

        verify(banco).queryForObject("select exists(select 1 from feature_flags_backoffice where codigo=? and habilitada)", Boolean.class, "catalogo.pesquisa");
    }
}
