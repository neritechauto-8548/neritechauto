package com.neritech.saas.financeiro.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;

@Entity
@Table(name = "fin_condicao_pagamento_parcelas")
@Getter
@Setter
public class CondicaoPagamentoParcela {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "condicao_pagamento_id", nullable = false)
    private CondicaoPagamento condicaoPagamento;
    @Column(name = "intervalo_dias", nullable = false)
    private Integer intervaloDias;
    @Column(name = "percentual", nullable = false, precision = 7, scale = 4)
    private BigDecimal percentual;
    @Column(name = "ordem", nullable = false)
    private Integer ordem;
}
