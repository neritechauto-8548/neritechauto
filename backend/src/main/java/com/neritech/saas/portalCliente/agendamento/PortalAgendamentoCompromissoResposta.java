package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalTime;

public record PortalAgendamentoCompromissoResposta(
        String id,
        String numeroAgendamento,
        String veiculoId,
        String placa,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        String status,
        String servicosSolicitados,
        boolean reagendamentoEmAberto) {
}
