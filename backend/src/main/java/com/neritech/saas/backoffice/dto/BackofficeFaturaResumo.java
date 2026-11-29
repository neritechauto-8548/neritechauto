package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BackofficeFaturaResumo(
        long id,
        String invoiceId,
        String subscriptionId,
        String status,
        BigDecimal valor,
        String moeda,
        String urlFatura,
        LocalDateTime periodoInicio,
        LocalDateTime periodoFim,
        LocalDateTime pagoEm,
        LocalDateTime atualizadoEm
) {}
