package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PortalAceitarReagendamentoRequest(@NotNull @Positive Integer versaoProposta) {
}
