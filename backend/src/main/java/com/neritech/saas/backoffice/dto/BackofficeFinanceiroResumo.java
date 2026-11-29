package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.util.List;

public record BackofficeFinanceiroResumo(long quantidade, List<MoedaResumo> porMoeda) {
    public record MoedaResumo(String moeda, long pagos, BigDecimal recebido,
                               long pendentes, BigDecimal pendente, long recusados, BigDecimal recusado) {}
}
