package com.neritech.saas.estoque.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record AjusteEstoqueRequest(
        @NotNull Long empresaId,
        @NotNull Long produtoId,
        @NotNull @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal quantidadeAtual,
        @NotBlank @Size(max = 500) String motivo,
        @Size(max = 2000) String observacoes) {
}
