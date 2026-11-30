package com.neritech.saas.gestaoUsuarios.integration;

import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;


import static org.assertj.core.api.Assertions.assertThat;

class MultitenancyIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private GrupoUsuarioRepository grupos;

    @Test
    @DisplayName("Uma empresa não encontra o usuário da outra")
    void isolamentoDeDados() {
        long empresaA = TestDataBuilder.criarEmpresaPersistida(jdbc);
        long empresaB = TestDataBuilder.criarEmpresaPersistida(jdbc);
        var grupoB = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaB).build());
        Usuario usuarioB = usuarioRepository.save(TestDataBuilder.umUsuario()
                .comEmail("user-b-" + empresaB + "@example.test")
                .comEmpresaId(empresaB).comGrupo(grupoB).build());

        assertThat(usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(usuarioB.getEmail(), empresaB)).isPresent();
        assertThat(usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(usuarioB.getEmail(), empresaA)).isEmpty();
    }
}
