package com.neritech.saas.informativos.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "informativos_destinatarios")
@Getter
@Setter
@NoArgsConstructor
public class InformativoDestinatario extends TenantEntity {
    @Column(name = "informativo_id", nullable = false)
    private Long informativoId;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "grupo_id")
    private Long grupoId;
}
