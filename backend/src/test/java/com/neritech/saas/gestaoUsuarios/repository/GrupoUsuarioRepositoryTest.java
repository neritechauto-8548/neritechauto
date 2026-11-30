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
        long empresaA = criarEmpresaPersistida();
        long empresaB = criarEmpresaPersistida();
        GrupoUsuario administrador = TestDataBuilder.umGrupoUsuario()
                .comDescricao("ADMINISTRADOR").comEmpresaId(empresaA).build();
        GrupoUsuario mecanico = TestDataBuilder.umGrupoUsuario()
                .comDescricao("MECANICO").comEmpresaId(empresaA).build();
        GrupoUsuario outroTenant = TestDataBuilder.umGrupoUsuario()
                .comDescricao("ADMINISTRADOR").comEmpresaId(empresaB).build();

        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(empresaA);
        grupos.saveAllAndFlush(List.of(administrador, mecanico));
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(empresaB);
        grupos.saveAndFlush(outroTenant);
        com.neritech.saas.common.tenancy.TenantContext.setCurrentTenant(empresaA);

        assertThat(grupos.findAllByEmpresaId(empresaA))
                .extracting(GrupoUsuario::getDescricao)
                .containsExactlyInAnyOrder("ADMINISTRADOR", "MECANICO");
    }
}
