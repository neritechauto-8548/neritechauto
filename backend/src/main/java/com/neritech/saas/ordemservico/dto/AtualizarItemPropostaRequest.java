package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import java.math.BigDecimal;

public record AtualizarItemPropostaRequest(
        @NotNull @DecimalMin("0.01") BigDecimal quantidade,
        @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal descontoPercentual,
        @DecimalMin("0.00") BigDecimal descontoValor,
        @Min(0) Integer tempoPrevistoMinutos,
        Long itemPaiId) {}
