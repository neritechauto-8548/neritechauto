package com.neritech.saas.security;

import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private GrupoUsuarioService grupoUsuarioService;

    @Mock
    private FuncionarioRepository funcionarios;

    @InjectMocks
    private CustomUserDetailsService userDetailsService;

    @Test
    @DisplayName("Deve carregar usuário por username (email)")
    void deveCarregarUsuarioPorUsername() {
        // Arrange
        Usuario usuario = TestDataBuilder.umUsuario().build();
        when(usuarioRepository.findByEmailIgnoreCaseOrLoginIgnoreCase(anyString(), anyString())).thenReturn(Optional.of(usuario));

        // Act
        UserDetails userDetails = userDetailsService.loadUserByUsername("test@email.com");

        // Assert
        assertThat(userDetails).isNotNull();
        assertThat(userDetails.getUsername()).isEqualTo(usuario.getEmail());
        assertThat(userDetails.getPassword()).isEqualTo(usuario.getSenha());
    }

    @Test
    @DisplayName("Deve lançar exceção quando usuário não encontrado")
    void deveLancarExcecaoQuandoUsuarioNaoEncontrado() {
        // Arrange
        when(usuarioRepository.findByEmailIgnoreCaseOrLoginIgnoreCase(anyString(), anyString())).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> userDetailsService.loadUserByUsername("notfound@email.com"))
                .isInstanceOf(UsernameNotFoundException.class);
    }
    @Test
    @DisplayName("Cargo administrativo não recebe privilégios de administrador")
    void naoDevePromoverCargoAdministrativo() {
        Usuario usuario = TestDataBuilder.umUsuario()
                 .comGrupo(TestDataBuilder.umGrupoUsuario().comNome("ADMINISTRATIVO").build())
                .build();
        when(usuarioRepository.findByEmailIgnoreCaseOrLoginIgnoreCase(anyString(), anyString())).thenReturn(Optional.of(usuario));

        UserDetails userDetails = userDetailsService.loadUserByUsername(usuario.getEmail());

        assertThat(userDetails.getAuthorities()).extracting("authority")
                .doesNotContain("ROLE_ADMIN");
    }

    @Test
    void recarregaPermissoesPeloGrupoDaEmpresaEmCadaAutenticacao() {
        GrupoUsuario grupo = GrupoUsuario.builder().id(41L).empresaId(8L).descricao("Atendimento").build();
        Usuario usuario = TestDataBuilder.umUsuario().comEmpresaId(8L).comGrupo(grupo).build();
        String email = usuario.getEmail();
        when(usuarioRepository.findByEmailIgnoreCaseOrLoginIgnoreCase(email, email)).thenReturn(Optional.of(usuario));
        when(grupoUsuarioService.permissoesAtivas(41L, 8L))
                .thenReturn(Set.of("perm_usuario_adicionar_usuarios"))
                .thenReturn(Set.of());

        assertThat(userDetailsService.loadUserByUsername(email).getAuthorities())
                .extracting("authority").containsExactly("perm_usuario_adicionar_usuarios");
        assertThat(userDetailsService.loadUserByUsername(email).getAuthorities()).isEmpty();
    }

}
