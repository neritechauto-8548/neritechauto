package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public record PortalCancelamentoResposta(
        String id,
        String agendamentoId,
        String veiculoId,
        String numeroAgendamento,
        String placa,
        String servicosSolicitados,
        String status,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        String observacao,
        OffsetDateTime solicitadoEm,
        OffsetDateTime resolvidoEm,
        int versao) {
}
