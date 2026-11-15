package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record PrevisaoPagamentoRequest(
        @NotBlank String tipoFavorecido,
        Long fornecedorId,
        Long funcionarioId,
        @NotBlank String descricao,
        String numeroDocumento,
        @NotNull Long planoContasId,
        @NotNull Long tipoDocumentoId,
        Long centroCustoId,
        Long contaBancariaId,
        @NotNull @Min(1) @Max(31) Integer diaPagamento,
        @NotNull @DecimalMin("0.01") BigDecimal valor) {}
