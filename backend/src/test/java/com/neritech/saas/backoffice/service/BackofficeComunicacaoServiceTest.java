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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class BackofficeComunicacaoServiceTest {
    @InjectMocks BackofficeComunicacaoService service;
    @Mock JdbcTemplate banco;
    private final BackofficeIdentity admin = new BackofficeIdentity(41, "ops@example.test", "Operações QA", Set.of("SUPORTE"), Set.of("comunicacao.editar"));

    @Test
    void exigePlanoQuandoAudienciaForSegmentadaPorPlano() {
        assertThatThrownBy(() -> service.criarComunicado("Manutenção programada", "A plataforma terá uma manutenção programada.", "PLANO", null, null, admin))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode().value()).isEqualTo(400));
        verifyNoInteractions(banco);
    }

    @Test
    void rejeitaCodigoDeModeloComCaracteresQueNaoSaoPermitidos() {
        assertThatThrownBy(() -> service.criarModelo("boas-vindas", "Boas-vindas", "Bem-vindo", "Olá, sua oficina já pode começar a usar a plataforma.", admin))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode().value()).isEqualTo(400));
        verifyNoInteractions(banco);
    }

    @Test
    void limitaTamanhoDePaginaAntesDeConsultarOBanco() {
        assertThatThrownBy(() -> service.listarComunicados(0, 101, "", null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode().value()).isEqualTo(400));
        verifyNoInteractions(banco);
    }
}
