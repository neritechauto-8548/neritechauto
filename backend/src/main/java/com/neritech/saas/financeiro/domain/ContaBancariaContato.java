package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "contas_bancarias_contatos")
@Getter
@Setter
public class ContaBancariaContato extends TenantEntity {
    @Column(name = "conta_bancaria_id", nullable = false)
    private Long contaBancariaId;

    @Column(name = "nome", nullable = false, length = 160)
    private String nome;

    @Column(name = "email", length = 160)
    private String email;

    @Column(name = "telefone", length = 30)
    private String telefone;
}
