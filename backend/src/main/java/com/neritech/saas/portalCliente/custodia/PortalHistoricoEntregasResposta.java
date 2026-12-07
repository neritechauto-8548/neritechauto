package com.neritech.saas.portalCliente.custodia;

import java.util.List;

public record PortalHistoricoEntregasResposta(
        String placa,
        String marca,
        String modelo,
        List<PortalEntregaResposta> entregas) {
}
