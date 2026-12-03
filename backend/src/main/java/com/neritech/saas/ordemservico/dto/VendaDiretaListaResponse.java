package com.neritech.saas.ordemservico.dto;

import com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Projection for the direct-sale list, including the persisted finance linkage. */
public record VendaDiretaListaResponse(
        Long id,
        Long empresaId,
        String numeroOS,
        Long clienteId,
        String nomeCliente,
        LocalDateTime dataAbertura,
        BigDecimal valorTotal,
        SituacaoVendaDireta situacaoVenda,
        Boolean financeiro) {
}
