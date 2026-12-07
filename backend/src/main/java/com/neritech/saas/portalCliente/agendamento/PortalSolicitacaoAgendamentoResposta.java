package com.neritech.saas.portalCliente.agendamento;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record PortalSolicitacaoAgendamentoResposta(
        String id,
        String veiculoId,
        LocalDate dataPreferida,
        String periodoPreferido,
        String servicoDesejado,
        String observacoes,
        String status,
        LocalDateTime solicitadaEm,
        boolean repetida) {
}
