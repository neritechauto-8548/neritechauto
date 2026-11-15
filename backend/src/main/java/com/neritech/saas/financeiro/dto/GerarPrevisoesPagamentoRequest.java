package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record GerarPrevisoesPagamentoRequest(@NotNull LocalDate inicio, @NotNull LocalDate fim,
        String tipoGeracao, Boolean dataEmissaoNoVencimento) {}
