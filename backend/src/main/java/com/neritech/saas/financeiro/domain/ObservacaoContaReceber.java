package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "fin_contas_receber_observacoes")
@Getter
@Setter
public class ObservacaoContaReceber extends TenantEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "conta_receber_id", nullable = false)
    private ContasReceber conta;
    @Column(name = "texto", nullable = false, columnDefinition = "TEXT")
    private String texto;
}
