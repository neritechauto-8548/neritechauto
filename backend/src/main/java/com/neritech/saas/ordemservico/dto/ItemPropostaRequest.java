package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ItemPropostaRequest(
        @NotBlank @Pattern(regexp = "SERVICO|PECA") String tipoItem,
        Long servicoId,
        Long produtoId,
        @Size(max = 500) String descricao,
        @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal quantidade,
        @DecimalMin("0.00") @Digits(integer = 8, fraction = 4) BigDecimal valorUnitario,
        @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal descontoPercentual,
        @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal descontoValor,
        @Min(0) Integer tempoPrevistoMinutos,
        Long itemPaiId,
        boolean temporario) {}
