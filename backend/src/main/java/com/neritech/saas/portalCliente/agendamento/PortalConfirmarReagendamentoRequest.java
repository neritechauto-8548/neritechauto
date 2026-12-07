package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;

public record PortalConfirmarReagendamentoRequest(@NotNull LocalTime horaFim) {
}
