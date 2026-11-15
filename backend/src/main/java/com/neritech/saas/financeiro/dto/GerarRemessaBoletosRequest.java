package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record GerarRemessaBoletosRequest(
        @NotNull Long contaBancariaId,
        @NotEmpty List<@NotNull Long> titulosIds) {}
