package com.neritech.saas.produtoServico.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record KitProdutoServicoRequest(
        @NotBlank @Size(max = 255) String descricao,
        @NotNull @DecimalMin("-100.00") @DecimalMax("100.00") BigDecimal acrescimoPercentual,
        @NotEmpty List<@Valid Item> itens) {
    public record Item(@NotBlank String tipoItem, @NotNull Long itemId,
                       @NotNull @DecimalMin(value = "0.001") BigDecimal quantidade,
                       @NotNull @DecimalMin("-100.00") @DecimalMax("100.00") BigDecimal acrescimoPercentual) {}
}
