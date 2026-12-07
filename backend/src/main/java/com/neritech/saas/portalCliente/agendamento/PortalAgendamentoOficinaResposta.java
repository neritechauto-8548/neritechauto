package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record PortalAgendamentoOficinaResposta(
        long id,
        long clienteId,
        String nomeCliente,
        long veiculoId,
        String placa,
        String marca,
        String modelo,
        LocalDate dataPreferida,
        String periodoPreferido,
        String servicoDesejado,
        String observacoes,
        String status,
        Long agendamentoId,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        LocalDateTime solicitadaEm,
        LocalDate dataContraproposta,
        LocalTime horaInicioContraproposta,
        LocalTime horaFimContraproposta,
        int versao) {
}
