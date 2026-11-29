package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeSuporteServiceTest {
    @InjectMocks BackofficeSuporteService service;
    @Mock JdbcTemplate banco;

    private final BackofficeIdentity admin = new BackofficeIdentity(7, "support@example.test", "Suporte QA", Set.of("SUPORTE"), Set.of("suporte.visualizar", "suporte.editar"));

    @Test
    void rejeitaPaginacaoEFiltrosInvalidosAntesDeAcessarOBanco() {
        assertThatThrownBy(() -> service.listar(-1, 25, "", null, null, null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.listar(0, 101, "", null, null, null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.listar(0, 25, "", "QUALQUER", null, null)).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void naoCriaChamadoComCategoriaDesconhecida() {
        assertThatThrownBy(() -> service.criar(42, "Solicitante", null, "Falha", "SEM_CATEGORIA", "NORMAL", "Descrição válida", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void calculaSlaDeUrgenciaERegistraAberturaEAuditoriaSemDuplicarDescricao() {
        when(banco.queryForObject(anyString(), eq(Boolean.class), any(Object[].class))).thenReturn(true);
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(501L);
        LocalDateTime inicio = LocalDateTime.now();

        long id = service.criar(42, "Solicitante QA", "qa@example.test", "Erro de acesso", "ACESSO", "URGENTE", "Falha ao autenticar no painel", admin);

        assertThat(id).isEqualTo(501);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).queryForObject(org.mockito.ArgumentMatchers.startsWith("insert into chamados_suporte_backoffice"), eq(Long.class), argumentos.capture());
        Timestamp sla = (Timestamp) argumentos.getValue()[8];
        assertThat(Duration.between(inicio.plusHours(4), sla.toLocalDateTime()).abs()).isLessThan(Duration.ofSeconds(2));
        verify(banco).update(org.mockito.ArgumentMatchers.startsWith("insert into interacoes_chamados_backoffice"), eq(501L), eq(7L), eq("Falha ao autenticar no painel"));
        ArgumentCaptor<Object[]> auditoria = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(org.mockito.ArgumentMatchers.startsWith("insert into auditoria_backoffice"), auditoria.capture());
        assertThat(auditoria.getValue()).contains("CRIAR_CHAMADO", "Chamado aberto na fila administrativa.").doesNotContain("Falha ao autenticar no painel");
    }
}
