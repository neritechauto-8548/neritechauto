package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public record PortalCancelamentoOficinaResposta(
        long id,
        long agendamentoId,
        long clienteId,
        String nomeCliente,
        long veiculoId,
        String placa,
        String numeroAgendamento,
        String servicosSolicitados,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        String observacao,
        String status,
        OffsetDateTime solicitadoEm,
        OffsetDateTime resolvidoEm,
        int versao) {
}
