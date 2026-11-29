package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BackofficeFinanceiroItem(long id, long empresaId, String empresa,
                                       String invoiceId, String subscriptionId, String status,
                                       BigDecimal valor, String moeda, String urlFatura,
                                       LocalDateTime pagoEm, LocalDateTime atualizadoEm) {}
