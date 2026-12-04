package com.neritech.saas.agendamento.dto;

import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import java.time.LocalDate;
import java.time.LocalTime;

/** Dados estritamente necessários para a tela de solicitações digitais. */
public record SolicitacaoAgendamentoResponse(
        Long id,
        Long empresaId,
        String empresaNome,
        String numeroAgendamento,
        Long clienteId,
        String nomeCliente,
        Long veiculoId,
        String placaVeiculo,
        String marcaVeiculo,
        String modeloVeiculo,
        LocalDate dataAgendamento,
        LocalTime horaInicio,
        LocalTime horaFim,
        String servicosSolicitados,
        String problemaRelatado,
        String observacoesCliente,
        StatusAgendamento status) {
}
