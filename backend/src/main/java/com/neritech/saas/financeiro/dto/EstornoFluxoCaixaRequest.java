package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record EstornoFluxoCaixaRequest(
        @NotNull Long planoContasId,
        @NotNull LocalDate dataEstorno) {
}
