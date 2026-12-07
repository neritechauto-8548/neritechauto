package com.neritech.saas.portalCliente.orcamento;

import java.time.Instant;

public record PortalDecisaoOrcamentoResposta(
        String recibo,
        String numero,
        int numeroRevisao,
        String resultado,
        Instant decididoEm,
        String autorNome,
        String autorEmail,
        boolean repetida) {
}
