package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "fin_grupos_contas_receber")
@Getter
@Setter
public class GrupoContasReceber extends TenantEntity {
    @Column(name = "tipo_grupo", nullable = false, length = 20)
    private String tipoGrupo;
}
