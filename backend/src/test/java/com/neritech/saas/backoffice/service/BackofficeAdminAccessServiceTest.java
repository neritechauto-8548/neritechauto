package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doReturn;
import static org.springframework.http.HttpStatus.CONFLICT;

@ExtendWith(MockitoExtension.class)
class BackofficeAdminAccessServiceTest {
    @InjectMocks BackofficeAdminAccessService service;
    @Mock JdbcTemplate banco;
    @Mock BackofficeStepUpService stepUp;

    private final BackofficeIdentity administrador = new BackofficeIdentity(
            7L, "admin@neritech.test", "Administradora", Set.of("SUPERADMINISTRADOR"), Set.of("usuarios.editar"));

    @Test
    void desativaOutraContaRevogaSessoesEAudita() {
        when(banco.queryForObject(BackofficeAdminAccessService.SQL_ALVO_ATIVO, Boolean.class, 42L)).thenReturn(true);
        when(banco.queryForObject(BackofficeAdminAccessService.SQL_ALVO_SUPERADMIN, Boolean.class, 42L)).thenReturn(false);
        when(banco.update("update administradores_plataforma set ativo = ?, atualizado_em = current_timestamp where id = ? and ativo = ?", false, 42L, true)).thenReturn(1);

        service.atualizarAcesso(42L, false, "Solicitação de desligamento aprovada.", "senhaAtual", "123456",
                administrador, "127.0.0.1", "Playwright");

        verify(stepUp).validar(7L, "senhaAtual", "123456");
        verify(banco).update("update administradores_plataforma set ativo = ?, atualizado_em = current_timestamp where id = ? and ativo = ?", false, 42L, true);
        verify(banco).update("update sessoes_backoffice set revogada_em = current_timestamp where administrador_id = ? and revogada_em is null", 42L);
        ArgumentCaptor<Object[]> auditoria = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(contains("insert into auditoria_backoffice"), auditoria.capture());
        assertThat(auditoria.getValue()).containsExactly(7L, "DESATIVAR_ADMINISTRADOR", "42",
                "Solicitação de desligamento aprovada.", null, "Playwright");
    }

    @Test
    void naoPermiteDesativarOUnicoSuperadministradorAtivo() {
        when(banco.queryForObject(BackofficeAdminAccessService.SQL_ALVO_ATIVO, Boolean.class, 42L)).thenReturn(true);
        when(banco.queryForObject(BackofficeAdminAccessService.SQL_ALVO_SUPERADMIN, Boolean.class, 42L)).thenReturn(true);
        when(banco.queryForList(anyString(), eq(Long.class))).thenReturn(List.of(42L));

        assertThatThrownBy(() -> service.atualizarAcesso(42L, false, "Desativação solicitada pelo responsável.",
                "senhaAtual", "123456", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(CONFLICT));
        verify(banco, org.mockito.Mockito.times(2)).queryForList(anyString(), eq(Long.class));
    }

    @Test
    void recusaAutoDesativacaoAntesDaReautenticacao() {
        assertThatThrownBy(() -> service.atualizarAcesso(7L, false, "Desativação solicitada pelo responsável.",
                "senhaAtual", "123456", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(CONFLICT));
        verifyNoInteractions(banco, stepUp);
    }

    @Test
    void recusaOperadorSemPermissaoDeAdministracao() {
        BackofficeIdentity auditor = new BackofficeIdentity(8L, "auditor@neritech.test", "Auditor",
                Set.of("AUDITOR"), Set.of("usuarios.visualizar"));

        assertThatThrownBy(() -> service.atualizarAcesso(42L, false, "Desativação solicitada pelo responsável.",
                "senhaAtual", "123456", auditor, null, null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(banco, stepUp);
    }

    @Test
    void substituiPerfisComStepUpERegistraResumoNaAuditoria() {
        doReturn(List.of("FINANCEIRO")).when(banco).queryForList(contains("from perfis_backoffice where codigo in"), eq(String.class), org.mockito.ArgumentMatchers.any(Object[].class));
        doReturn(List.of("SUPORTE")).doReturn(List.of("SUPORTE")).when(banco).queryForList(contains("where ap.administrador_id = ? order by p.codigo"), eq(String.class), eq(42L));
        when(banco.queryForObject("select ativo from administradores_plataforma where id = ?", Boolean.class, 42L)).thenReturn(true, true);

        service.atualizarPerfis(42L, Set.of("FINANCEIRO"), "Mudança aprovada pela liderança.",
                "senhaAtual", "123456", administrador, "127.0.0.1", "Playwright");

        verify(stepUp).validar(7L, "senhaAtual", "123456");
        verify(banco).update(contains("delete from administradores_perfis_backoffice"), eq(42L));
        verify(banco).update(contains("insert into administradores_perfis_backoffice"), eq(42L), eq("FINANCEIRO"));
        verify(banco).update(contains("insert into auditoria_backoffice"), org.mockito.ArgumentMatchers.eq(7L),
                org.mockito.ArgumentMatchers.eq("ALTERAR_PERFIS_ADMINISTRADOR"), org.mockito.ArgumentMatchers.eq("42"),
                org.mockito.ArgumentMatchers.contains("perfis anteriores=SUPORTE"),
                org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.eq("Playwright"));
    }

    @Test
    void naoPermiteRemoverPerfilDoUltimoSuperadministradorAtivo() {
        doReturn(List.of("FINANCEIRO")).when(banco).queryForList(contains("from perfis_backoffice where codigo in"), eq(String.class), org.mockito.ArgumentMatchers.any(Object[].class));
        doReturn(List.of("SUPERADMINISTRADOR")).doReturn(List.of("SUPERADMINISTRADOR")).when(banco)
                .queryForList(contains("where ap.administrador_id = ? order by p.codigo"), eq(String.class), eq(42L));
        when(banco.queryForObject("select ativo from administradores_plataforma where id = ?", Boolean.class, 42L)).thenReturn(true, true);
        when(banco.queryForObject(contains("select count(*) from administradores_plataforma"), eq(Integer.class))).thenReturn(1);

        assertThatThrownBy(() -> service.atualizarPerfis(42L, Set.of("FINANCEIRO"), "Mudança aprovada pela liderança.",
                "senhaAtual", "123456", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(CONFLICT));

        verify(stepUp).validar(7L, "senhaAtual", "123456");
        verify(banco, never()).update(contains("delete from administradores_perfis_backoffice"), eq(42L));
    }

    @Test
    void impedeAutogerenciamentoDePerfisAntesDeConsultarBanco() {
        assertThatThrownBy(() -> service.atualizarPerfis(7L, Set.of("AUDITOR"), "Mudança aprovada pela liderança.",
                "senhaAtual", "123456", administrador, null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(CONFLICT));
        verifyNoInteractions(banco, stepUp);
    }
}
