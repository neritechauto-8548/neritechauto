package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ItemOSProdutoRequest(
        @Positive Long ordemServicoId,
        @Positive Long produtoId,
        @Size(max = 500) String descricao,
        @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal quantidade,
        @NotNull @PositiveOrZero @Digits(integer = 6, fraction = 4) BigDecimal valorUnitario,
        @NotNull BigDecimal valorTotal,
        @PositiveOrZero @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal descontoPercentual,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal descontoValor,
        @NotNull BigDecimal valorFinal,
        @Size(max = 50) String loteNumero,
        @Positive Long localizacaoEstoqueId,
        @Positive Long fornecedorId,
        @PositiveOrZero @Digits(integer = 6, fraction = 4) BigDecimal precoCusto,
        @PositiveOrZero Integer garantiaMeses,
        @Size(max = 80) String numeroSerie,
        @Size(max = 8000) String observacoes,
        Boolean aprovadoCliente) {
}
