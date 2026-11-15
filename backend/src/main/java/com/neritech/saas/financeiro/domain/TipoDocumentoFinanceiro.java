package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "fin_tipos_documento", uniqueConstraints = @UniqueConstraint(name = "uk_fin_tipo_documento_empresa_sigla", columnNames = {"empresa_id", "sigla"}))
@Getter
@Setter
public class TipoDocumentoFinanceiro extends TenantEntity {
    @Column(name = "sigla", nullable = false, length = 20)
    private String sigla;
    @Column(name = "descricao", nullable = false, length = 160)
    private String descricao;
    @Column(name = "gera_financeiro", nullable = false)
    private boolean geraFinanceiro;
    @Column(name = "credenciamento", length = 120)
    private String credenciamento;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "condicao_pagamento_fiscal_id")
    private CondicaoPagamento condicaoPagamentoFiscal;
    @Column(name = "documento_fiscal", nullable = false)
    private boolean documentoFiscal;
    @Column(name = "liquidar_a_vista", nullable = false)
    private boolean liquidarAVista;
    @Column(name = "aplicar_taxa_fixa", nullable = false)
    private boolean aplicarTaxaFixa;
    @Column(name = "incluir_conta_bancaria", nullable = false)
    private boolean incluirContaBancaria;
    @Column(name = "incluir_plano_contas", nullable = false)
    private boolean incluirPlanoContas;
    @Column(name = "bloquear_exclusao_compra", nullable = false)
    private boolean bloquearExclusaoCompra;
    @Column(name = "ativo", nullable = false)
    private boolean ativo = true;
}
