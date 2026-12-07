package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.time.LocalTime;

public record PortalAgendamentoConfirmarOficinaRequest(
        @NotNull LocalDate dataAgendamento,
        @NotNull LocalTime horaInicio,
        @NotNull LocalTime horaFim,
        @Positive Long mecanicoAlocadoId) {
}
