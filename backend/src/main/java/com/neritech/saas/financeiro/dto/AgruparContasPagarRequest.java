package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record AgruparContasPagarRequest(@NotEmpty List<Long> contasIds) {
}
