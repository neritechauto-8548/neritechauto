package com.neritech.saas.financeiro.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record GerarParcelasContasPagarRequest(@NotEmpty @Size(max = 120) List<@Valid ContasPagarRequest> parcelas) {
}
