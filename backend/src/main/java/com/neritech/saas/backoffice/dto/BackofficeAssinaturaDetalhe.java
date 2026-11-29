package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BackofficeAssinaturaDetalhe(
        long id,
        String plano,
        String statusInterno,
        String statusStripe,
        String periodicidade,
        String moeda,
        BigDecimal valorMensal,
        BigDecimal valorAnual,
        BigDecimal descontoPercentual,
        String stripeCustomerId,
        String stripeSubscriptionId,
        String stripeProductId,
        String stripePriceId,
        String ultimaFaturaId,
        LocalDate inicio,
        LocalDate fim,
        LocalDate cancelamentoEm,
        LocalDateTime fimAvaliacao,
        boolean cancelamentoAgendado
) {}
