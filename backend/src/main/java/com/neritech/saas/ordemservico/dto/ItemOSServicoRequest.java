package com.neritech.saas.ordemservico.dto;

import com.neritech.saas.ordemservico.domain.enums.StatusExecucao;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ItemOSServicoRequest(
        @NotNull @Positive Long ordemServicoId,
        @Positive Long servicoId,
        @Size(max = 500) String descricao,
        @Positive @Digits(integer = 6, fraction = 2) BigDecimal quantidade,
        @NotNull @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorUnitario,
        @NotNull BigDecimal valorTotal,
        @PositiveOrZero @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal descontoPercentual,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal descontoValor,
        @NotNull BigDecimal valorFinal,
        @Positive Long mecanicoExecutorId,
        @PositiveOrZero Integer tempoExecucaoPrevisto,
        StatusExecucao statusExecucao,
        @PositiveOrZero Integer garantiaDias,
        @Size(max = 8000) String observacoes,
        Boolean aprovadoCliente,
        @PositiveOrZero @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal comissaoPercentual,
        @PositiveOrZero Integer ordemExecucao) {
}
