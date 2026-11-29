package com.neritech.saas.ordemservico.dto;

import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.time.LocalDate;

public record FinalizarPropostaOrcamentoRequest(
        @NotNull LocalDate dataEntrada,
        @NotNull LocalDate previsaoSaida,
        @NotNull @PositiveOrZero Integer quilometragemEntrada,
        String autorizacaoComplementar,
        NivelCombustivel nivelCombustivelEntrada) {}
