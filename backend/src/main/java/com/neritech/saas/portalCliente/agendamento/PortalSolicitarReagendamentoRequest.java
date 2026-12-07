package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;

public record PortalSolicitarReagendamentoRequest(
        @NotNull LocalDate dataPreferida,
        @NotNull LocalTime horaPreferida,
        @NotBlank @Size(max = 1000) String motivo,
        @Size(max = 2000) String observacoes) {
}
