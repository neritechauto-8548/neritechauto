package com.neritech.saas.gestaoUsuarios.service;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioRequest;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class GrupoUsuarioServiceTest {
    @Mock private GrupoUsuarioRepository grupos;
    @Mock private UsuarioRepository usuarios;
    @Mock private JdbcTemplate jdbc;
    @Mock private ObjectMapper json;
    @InjectMocks private GrupoUsuarioService servico;

    @BeforeEach
    void prepararEmpresaAtual() { TenantContext.setCurrentTenant(1L); }

    @AfterEach
    void limparEmpresaAtual() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void rejeitaNomeDeGrupoAdministradorReservado() {
        var pedido = new GrupoUsuarioRequest("ADMINISTRADOR", null, true, Set.of(), null);

        assertThatThrownBy(() -> servico.criar(pedido))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("predefinido");
        verify(grupos, never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void impedeGrupoPersonalizadoDeConcederPermissaoQueNaoPossui() {
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(
                "operador", null, "perm_matriz_adicionar_grupos_usuarios"));

        assertThatThrownBy(() -> servico.validarDelegacao(Set.of("perm_usuario_adicionar_usuarios")))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void permiteDelegarPermissaoQueJaPossui() {
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(
                "operador", null, "perm_usuario_adicionar_usuarios"));

        assertThat(servico.podeDelegar(Set.of("perm_usuario_adicionar_usuarios"))).isTrue();
    }
}
