package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.agendamento.domain.enums.PeriodoPreferido;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record PortalSolicitacaoAgendamentoRequest(
        @NotNull Long veiculoId,
        @NotBlank @Size(max = 500) String servicoDesejado,
        @NotNull LocalDate dataPreferida,
        @NotNull PeriodoPreferido periodoPreferido,
        @Size(max = 2000) String observacoes) {
}
