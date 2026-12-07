package com.neritech.saas.portalCliente.orcamento;

import java.util.List;

public record PortalOrcamentosPaginaResposta(List<PortalOrcamentoResumoResposta> items,
        int page, int size, long total) {
}
