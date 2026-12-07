package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record AtualizarItemPropostaRequest(
        @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal quantidade,
        @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal descontoPercentual,
        @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal descontoValor,
        @Min(0) Integer tempoPrevistoMinutos,
        Long itemPaiId) {}
