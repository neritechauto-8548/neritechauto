package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public record PortalReagendamentoResposta(
        String id,
        String agendamentoOriginalId,
        String veiculoId,
        String status,
        LocalDate dataOriginal,
        LocalTime horaOriginal,
        LocalTime horaFimOriginal,
        LocalDate dataPreferida,
        LocalTime horaPreferida,
        String motivo,
        String observacoes,
        LocalDate dataContraproposta,
        LocalTime horaInicioContraproposta,
        LocalTime horaFimContraproposta,
        OffsetDateTime expiraEm,
        String agendamentoNovoId,
        OffsetDateTime solicitadaEm,
        int versao) {
}
