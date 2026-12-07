package com.neritech.saas.portalCliente.orcamento;

import java.math.BigDecimal;
import java.util.List;

public record PortalOrcamentoDetalheResposta(
        PortalOrcamentoResumoResposta orcamento,
        List<Item> itens) {

    public record Item(
            String id,
            String itemPaiId,
            String tipo,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal descontoPercentual,
            BigDecimal descontoValor,
            BigDecimal valorTotal,
            Integer tempoPrevistoMinutos,
            String resposta,
            String motivoRecusa) {
    }
}
