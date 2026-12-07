package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public record PortalSolicitacaoAgendamentoResposta(
        String id,
        String veiculoId,
        LocalDate dataPreferida,
        String periodoPreferido,
        String servicoDesejado,
        String observacoes,
        String status,
        LocalDateTime solicitadaEm,
        boolean repetida,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        LocalDate dataContraproposta,
        LocalTime horaInicioContraproposta,
        LocalTime horaFimContraproposta,
        OffsetDateTime expiraEm,
        int versao) {
}
