package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeAdministradorResumo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@ExtendWith(MockitoExtension.class)
class BackofficeAdministradorServiceTest {
    @InjectMocks BackofficeAdministradorService service;
    @Mock JdbcTemplate banco;

    @Test
    void validaSituacaoAntesDeConsultarBanco() {
        assertThatThrownBy(() -> service.listar(0, 25, "", "SUPERADMINISTRADOR"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        verifyNoInteractions(banco);
    }

    @Test
    void mostraPerfisBloqueioESessoesMasNuncaSelecionaCredenciais() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(2L);
        doReturn(List.<BackofficeAdministradorResumo>of()).when(banco)
                .query(anyString(), any(RowMapper.class), any(Object[].class));

        var pagina = service.listar(0, 25, "auditoria", "BLOQUEADO");

        assertThat(pagina.totalItens()).isEqualTo(2);
        ArgumentCaptor<String> consulta = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).queryForObject(consulta.capture(), eq(Long.class), argumentos.capture());
        assertThat(consulta.getValue()).contains("a.email", "perfis.lista", "a.bloqueado_ate > current_timestamp");
        assertThat(consulta.getValue()).doesNotContain("senha_hash", "segredo_mfa");
        assertThat(argumentos.getValue()).contains("%auditoria%", "BLOQUEADO");
        ArgumentCaptor<String> consultaPagina = ArgumentCaptor.forClass(String.class);
        verify(banco).query(consultaPagina.capture(), any(RowMapper.class), any(Object[].class));
        assertThat(consultaPagina.getValue()).contains("sessoes_ativas", "s.revogada_em is null", "s.expira_em > current_timestamp");
        assertThat(consultaPagina.getValue()).doesNotContain("senha_hash", "segredo_mfa");
    }
}
