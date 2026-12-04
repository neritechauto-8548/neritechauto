package com.neritech.saas.agendamento.dto;

import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import java.time.LocalDate;
import java.time.LocalTime;

/** Dados mínimos necessários para montar o calendário da oficina. */
public record AgendamentoCalendarioResponse(
        Long id,
        Long clienteId,
        String clienteNome,
        Long veiculoId,
        String tipoAgendamentoNome,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        Long mecanicoPreferidoId,
        Long mecanicoAlocadoId,
        String responsavelNome,
        StatusAgendamento status,
        CanalAgendamento canalAgendamento,
        String problemaRelatado) {
}
