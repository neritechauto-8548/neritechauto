package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.NotNull;

public record PropostaOrcamentoRequest(@NotNull Long clienteId, @NotNull Long veiculoId, String problemaRelatado) {}
