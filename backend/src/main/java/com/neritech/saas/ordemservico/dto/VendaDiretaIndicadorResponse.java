package com.neritech.saas.ordemservico.dto;

import com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta;
import java.math.BigDecimal;

public record VendaDiretaIndicadorResponse(
        SituacaoVendaDireta situacaoVenda,
        Long quantidade,
        BigDecimal valorTotal) {
}
