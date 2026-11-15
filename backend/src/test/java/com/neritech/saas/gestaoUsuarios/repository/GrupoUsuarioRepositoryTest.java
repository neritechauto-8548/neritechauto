package com.neritech.saas.gestaoUsuarios.repository;

import com.neritech.saas.BaseRepositoryTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GrupoUsuarioRepositoryTest extends BaseRepositoryTest {
    @Autowired private GrupoUsuarioRepository grupos;

    @Test
    void listaSomenteGruposDaEmpresaInformada() {
        GrupoUsuario administrador = TestDataBuilder.umGrupoUsuario()
                .comDescricao("ADMINISTRADOR").comEmpresaId(1L).build();
        GrupoUsuario mecanico = TestDataBuilder.umGrupoUsuario()
                .comDescricao("MECANICO").comEmpresaId(1L).build();
        GrupoUsuario outroTenant = TestDataBuilder.umGrupoUsuario()
                .comDescricao("ADMINISTRADOR").comEmpresaId(2L).build();

        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(1L);
        grupos.saveAllAndFlush(List.of(administrador, mecanico));
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(2L);
        grupos.saveAndFlush(outroTenant);
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(1L);

        assertThat(grupos.findAllByEmpresaId(1L))
                .extracting(GrupoUsuario::getDescricao)
                .containsExactlyInAnyOrder("ADMINISTRADOR", "MECANICO");
    }
}
