package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PropostaOrcamentoRequest(@NotNull Long clienteId, @NotNull Long veiculoId,
        @Size(max = 4000) String problemaRelatado) {}
