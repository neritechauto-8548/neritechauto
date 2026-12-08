package com.neritech.saas.portalCliente.documento;

import java.util.List;

public record PortalDocumentosPaginaResposta(
        List<PortalDocumentoResumoResposta> items,
        int page,
        int size,
        long total) {
}
