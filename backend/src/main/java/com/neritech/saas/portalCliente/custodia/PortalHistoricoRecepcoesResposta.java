package com.neritech.saas.portalCliente.custodia;

import java.util.List;

public record PortalHistoricoRecepcoesResposta(
        String placa,
        String marca,
        String modelo,
        List<PortalRecepcaoResposta> recepcoes) {
}
