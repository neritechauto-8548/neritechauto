package com.neritech.saas.gestaoUsuarios.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "grupos_usuarios")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class GrupoUsuario extends TenantEntity {

    public static final String ADMINISTRADOR_GERAL = "ADMINISTRADOR_GERAL";

    @Column(name = "descricao", nullable = false, length = 120)
    private String descricao;

    @Builder.Default
    @Column(nullable = false)
    private Boolean sistema = false;

    @Builder.Default
    @Column(nullable = false)
    private Boolean ativo = true;

    public boolean administradorDoSistema() {
        return Boolean.TRUE.equals(sistema) && nomeAdministrativo(descricao);
    }

    public static boolean nomeAdministrativo(String descricao) {
        return descricao != null && java.util.Set.of("ADMIN", "ADMINISTRADOR", "SUPER_ADMIN", ADMINISTRADOR_GERAL)
                .contains(descricao.trim().toUpperCase(java.util.Locale.ROOT));
    }
}
