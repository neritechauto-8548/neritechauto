package com.neritech.saas.gestaoUsuarios.repository;

import com.neritech.saas.BaseRepositoryTest;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class UsuarioRepositoryTest extends BaseRepositoryTest {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Test
    @DisplayName("Deve encontrar usuário por email e empresaId")
    void deveEncontrarUsuarioPorEmail() {
        // Arrange
        Usuario usuario = usuarioComGrupo(criarEmpresaPersistida()).build();
        usuarioRepository.save(usuario);

        // Act
        Optional<Usuario> found = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(usuario.getEmail(), usuario.getEmpresaId());

        // Assert
        assertThat(found).isPresent();
        assertThat(found.get().getEmail()).isEqualTo(usuario.getEmail());
    }

    @Test
    @DisplayName("Deve verificar se email existe na empresa")
    void deveVerificarSeEmailExiste() {
        // Arrange
        Usuario usuario = usuarioComGrupo(criarEmpresaPersistida()).build();
        usuarioRepository.save(usuario);

        // Act
        boolean exists = usuarioRepository.existsByEmailIgnoreCaseAndEmpresaId(usuario.getEmail(), usuario.getEmpresaId());

        // Assert
        assertThat(exists).isTrue();
    }

    @Test
    @DisplayName("Não deve encontrar usuário de outra empresa")
    void naoDeveEncontrarUsuarioDeOutraEmpresa() {
        // Arrange
        long empresaA = criarEmpresaPersistida();
        long empresaB = criarEmpresaPersistida();
        Usuario usuario = usuarioComGrupo(empresaB).build();
        // A inserção pertence à empresa 2; depois testar a leitura no contexto da empresa 1.
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(empresaB);
        usuarioRepository.saveAndFlush(usuario);
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(empresaA);

        // Act
        Optional<Usuario> found = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(usuario.getEmail(), empresaA);

        // Assert
        assertThat(found).isEmpty();
    }
}
