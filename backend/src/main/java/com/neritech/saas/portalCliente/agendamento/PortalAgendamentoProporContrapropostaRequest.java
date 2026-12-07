package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record PortalAgendamentoProporContrapropostaRequest(
        @NotNull LocalDate dataAgendamento,
        @NotNull LocalTime horaInicio,
        @NotNull LocalTime horaFim,
        @NotNull LocalDateTime expiraEm) {
}
