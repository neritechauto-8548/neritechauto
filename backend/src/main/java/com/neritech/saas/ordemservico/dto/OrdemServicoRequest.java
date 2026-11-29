package com.neritech.saas.ordemservico.dto;

import com.neritech.saas.ordemservico.domain.enums.MetodoAprovacao;
import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import com.neritech.saas.ordemservico.domain.enums.PrioridadeOS;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record OrdemServicoRequest(
        @NotNull @Positive Long empresaId,
        @NotBlank @Size(max = 20) String numeroOS,
        @Positive Long clienteId,
        @Positive Long veiculoId,
        @Positive Long statusId,
        @NotNull TipoOS tipoOS,
        PrioridadeOS prioridade,
        LocalDateTime dataAbertura,
        LocalDateTime dataPromessa,
        @PositiveOrZero Integer quilometragemEntrada,
        NivelCombustivel nivelCombustivelEntrada,
        @Positive Long consultorResponsavelId,
        @Positive Long mecanicoResponsavelId,
        @Size(max = 20000) String equipeExecucao,
        @Size(max = 8000) String problemaRelatado,
        @Size(max = 8000) String solucaoAplicada,
        @Size(max = 8000) String observacoesInternas,
        @Size(max = 8000) String observacoesCliente,
        @Size(max = 100000) String comentarios,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorServicos,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorProdutos,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorDesconto,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorAcrescimo,
        @NotNull @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorTotal,
        @Positive Long formaPagamentoId,
        @Positive Long condicaoPagamentoId,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal valorEntrada,
        Boolean aprovadoCliente,
        MetodoAprovacao metodoAprovacao,
        @PositiveOrZero Integer garantiaDias) {
}
