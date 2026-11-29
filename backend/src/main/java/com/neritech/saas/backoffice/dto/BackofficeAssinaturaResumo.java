package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record BackofficeAssinaturaResumo(long id, long empresaId, String empresa, String documento, String email,
                                         String plano, String statusInterno, String statusStripe, String situacao,
                                         String periodicidade, String moeda, BigDecimal valorMensal,
                                         LocalDate proximaCobranca, String stripeSubscriptionId,
                                         boolean cancelamentoAgendado) {}
