package com.neritech.saas.empresa.domain;

import com.neritech.saas.common.audit.BaseEntity;
import com.neritech.saas.empresa.domain.enums.FormaPagamento;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "assinaturas_empresas")
public class AssinaturaEmpresa extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id", nullable = false)
    private Empresa empresa;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plano_id", nullable = false)
    private PlanoAssinatura plano;

    @NotNull
    @Column(name = "data_inicio", nullable = false)
    private LocalDate dataInicio;

    @NotNull
    @Column(name = "data_fim", nullable = false)
    private LocalDate dataFim;

    @Column(name = "data_vencimento_mensal")
    private Integer dataVencimentoMensal = 5;

    @NotNull
    @DecimalMin("0.0")
    @Column(name = "valor_mensal", nullable = false, precision = 10, scale = 2)
    private BigDecimal valorMensal;

    @Column(name = "valor_anual", precision = 10, scale = 2)
    private BigDecimal valorAnual;

    @Column(name = "desconto_percentual", precision = 5, scale = 2)
    private BigDecimal descontoPercentual = BigDecimal.ZERO;

    @Column(name = "status", length = 20)
    @Enumerated(EnumType.STRING)
    private StatusAssinatura status;

    @Column(name = "forma_pagamento", length = 20)
    @Enumerated(EnumType.STRING)
    private FormaPagamento formaPagamento;

    @Column(name = "renovacao_automatica")
    private Boolean renovacaoAutomatica = true;

    @Column(name = "data_cancelamento")
    private LocalDate dataCancelamento;

    @Column(name = "motivo_cancelamento", columnDefinition = "TEXT")
    private String motivoCancelamento;

    @Column(name = "stripe_subscription_id", length = 255)
    private String stripeSubscriptionId;

    @Column(name = "stripe_checkout_session_id", length = 255)
    private String stripeCheckoutSessionId;

    @Column(name = "usuario_checkout_id")
    private Long usuarioCheckoutId;

    @Column(name = "stripe_price_id", length = 255)
    private String stripePriceId;

    @Column(name = "chave_idempotencia_checkout", length = 80)
    private String chaveIdempotenciaCheckout;

    @Column(name = "stripe_status", length = 40)
    private String stripeStatus;

    @Column(name = "periodicidade", length = 10)
    private String periodicidade;

    @Column(name = "cancelamento_ao_fim_periodo", nullable = false)
    private Boolean cancelamentoAoFimPeriodo = false;

    @Column(name = "ultima_fatura_id", length = 255)
    private String ultimaFaturaId;

    @Column(name = "chave_idempotencia_cancelamento", length = 80)
    private String chaveIdempotenciaCancelamento;

    @Column(name = "chave_idempotencia_reativacao", length = 80)
    private String chaveIdempotenciaReativacao;

    @Column(name = "stripe_product_id", length = 255)
    private String stripeProductId;

    @Column(name = "stripe_customer_id", length = 255)
    private String stripeCustomerId;

    @Column(name = "trial_ends_at")
    private java.time.LocalDateTime trialEndsAt;

    @Column(name = "subscription_ends_at")
    private java.time.LocalDateTime subscriptionEndsAt;

    @Column(name = "grace_period_ends_at")
    private java.time.LocalDateTime gracePeriodEndsAt;

    public AssinaturaEmpresa() {
    }

    // Getters and Setters
    public String getStripeCustomerId() {
        return stripeCustomerId;
    }

    public void setStripeCustomerId(String stripeCustomerId) {
        this.stripeCustomerId = stripeCustomerId;
    }

    public java.time.LocalDateTime getTrialEndsAt() {
        return trialEndsAt;
    }

    public void setTrialEndsAt(java.time.LocalDateTime trialEndsAt) {
        this.trialEndsAt = trialEndsAt;
    }

    public java.time.LocalDateTime getSubscriptionEndsAt() {
        return subscriptionEndsAt;
    }

    public void setSubscriptionEndsAt(java.time.LocalDateTime subscriptionEndsAt) {
        this.subscriptionEndsAt = subscriptionEndsAt;
    }

    public java.time.LocalDateTime getGracePeriodEndsAt() {
        return gracePeriodEndsAt;
    }

    public void setGracePeriodEndsAt(java.time.LocalDateTime gracePeriodEndsAt) {
        this.gracePeriodEndsAt = gracePeriodEndsAt;
    }

    // Getters and Setters (simplified)
    public Empresa getEmpresa() {
        return empresa;
    }

    public void setEmpresa(Empresa empresa) {
        this.empresa = empresa;
    }

    public PlanoAssinatura getPlano() {
        return plano;
    }

    public void setPlano(PlanoAssinatura plano) {
        this.plano = plano;
    }

    public LocalDate getDataInicio() {
        return dataInicio;
    }

    public void setDataInicio(LocalDate dataInicio) {
        this.dataInicio = dataInicio;
    }

    public LocalDate getDataFim() {
        return dataFim;
    }

    public void setDataFim(LocalDate dataFim) {
        this.dataFim = dataFim;
    }

    public Integer getDataVencimentoMensal() {
        return dataVencimentoMensal;
    }

    public void setDataVencimentoMensal(Integer dataVencimentoMensal) {
        this.dataVencimentoMensal = dataVencimentoMensal;
    }

    public BigDecimal getValorMensal() {
        return valorMensal;
    }

    public void setValorMensal(BigDecimal valorMensal) {
        this.valorMensal = valorMensal;
    }

    public BigDecimal getValorAnual() {
        return valorAnual;
    }

    public void setValorAnual(BigDecimal valorAnual) {
        this.valorAnual = valorAnual;
    }

    public BigDecimal getDescontoPercentual() {
        return descontoPercentual;
    }

    public void setDescontoPercentual(BigDecimal descontoPercentual) {
        this.descontoPercentual = descontoPercentual;
    }

    public StatusAssinatura getStatus() {
        return status;
    }

    public void setStatus(StatusAssinatura status) {
        this.status = status;
    }

    public FormaPagamento getFormaPagamento() {
        return formaPagamento;
    }

    public void setFormaPagamento(FormaPagamento formaPagamento) {
        this.formaPagamento = formaPagamento;
    }

    public Boolean getRenovacaoAutomatica() {
        return renovacaoAutomatica;
    }

    public void setRenovacaoAutomatica(Boolean renovacaoAutomatica) {
        this.renovacaoAutomatica = renovacaoAutomatica;
    }

    public LocalDate getDataCancelamento() {
        return dataCancelamento;
    }

    public void setDataCancelamento(LocalDate dataCancelamento) {
        this.dataCancelamento = dataCancelamento;
    }

    public String getMotivoCancelamento() {
        return motivoCancelamento;
    }

    public void setMotivoCancelamento(String motivoCancelamento) {
        this.motivoCancelamento = motivoCancelamento;
    }

    public String getStripeSubscriptionId() {
        return stripeSubscriptionId;
    }

    public void setStripeSubscriptionId(String stripeSubscriptionId) {
        this.stripeSubscriptionId = stripeSubscriptionId;
    }

    public String getStripeCheckoutSessionId() { return stripeCheckoutSessionId; }
    public void setStripeCheckoutSessionId(String value) { this.stripeCheckoutSessionId = value; }
    public Long getUsuarioCheckoutId() { return usuarioCheckoutId; }
    public void setUsuarioCheckoutId(Long value) { this.usuarioCheckoutId = value; }
    public String getStripePriceId() { return stripePriceId; }
    public void setStripePriceId(String value) { this.stripePriceId = value; }
    public String getChaveIdempotenciaCheckout() { return chaveIdempotenciaCheckout; }
    public void setChaveIdempotenciaCheckout(String value) { this.chaveIdempotenciaCheckout = value; }
    public String getStripeStatus() { return stripeStatus; }
    public void setStripeStatus(String value) { this.stripeStatus = value; }
    public String getPeriodicidade() { return periodicidade; }
    public void setPeriodicidade(String value) { this.periodicidade = value; }
    public Boolean getCancelamentoAoFimPeriodo() { return cancelamentoAoFimPeriodo; }
    public void setCancelamentoAoFimPeriodo(Boolean value) { this.cancelamentoAoFimPeriodo = value; }
    public String getUltimaFaturaId() { return ultimaFaturaId; }
    public void setUltimaFaturaId(String value) { this.ultimaFaturaId = value; }
    public String getChaveIdempotenciaCancelamento() { return chaveIdempotenciaCancelamento; }
    public void setChaveIdempotenciaCancelamento(String value) { this.chaveIdempotenciaCancelamento = value; }
    public String getChaveIdempotenciaReativacao() { return chaveIdempotenciaReativacao; }
    public void setChaveIdempotenciaReativacao(String value) { this.chaveIdempotenciaReativacao = value; }

    public String getStripeProductId() {
        return stripeProductId;
    }

    public void setStripeProductId(String stripeProductId) {
        this.stripeProductId = stripeProductId;
    }
}
