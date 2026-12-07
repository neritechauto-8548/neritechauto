package com.neritech.saas.portalCliente.orcamento;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PortalOrcamentoResumoResposta(
        String id,
        String numero,
        int numeroRevisao,
        String oficina,
        String placa,
        String veiculo,
        String problemaRelatado,
        String condicoesPagamento,
        String status,
        BigDecimal totalServicos,
        BigDecimal totalPecas,
        BigDecimal totalDesconto,
        BigDecimal valorTotal,
        LocalDateTime emitidoEm,
        LocalDateTime validoAte,
        String ordemServicoId) {
}
