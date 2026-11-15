package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

public record CondicaoPagamentoParcelaRequest(
        @NotNull @PositiveOrZero Integer intervaloDias,
        @NotNull @DecimalMin("0.0001") @DecimalMax("100.0000") BigDecimal percentual) {}
