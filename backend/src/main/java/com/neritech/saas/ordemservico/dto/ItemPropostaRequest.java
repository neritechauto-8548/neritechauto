package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ItemPropostaRequest(
        @NotBlank @Pattern(regexp = "SERVICO|PECA") String tipoItem,
        Long servicoId,
        Long produtoId,
        @Size(max = 500) String descricao,
        @NotNull @DecimalMin("0.01") BigDecimal quantidade,
        @DecimalMin("0.00") BigDecimal valorUnitario,
        @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal descontoPercentual,
        @DecimalMin("0.00") BigDecimal descontoValor,
        @Min(0) Integer tempoPrevistoMinutos,
        Long itemPaiId,
        boolean temporario) {}
