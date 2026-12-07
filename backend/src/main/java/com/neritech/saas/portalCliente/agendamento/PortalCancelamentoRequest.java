package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.Size;

public record PortalCancelamentoRequest(@Size(max = 1000) String observacao) {
}
