package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public record PortalReagendamentoOficinaResposta(
        long id,
        long clienteId,
        String nomeCliente,
        long veiculoId,
        String placa,
        String servicos,
        String estado,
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
        Long agendamentoNovoId,
        int versao) {
}
