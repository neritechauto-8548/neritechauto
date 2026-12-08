package com.neritech.saas.portalCliente.documento;

import java.time.Instant;

public record PortalDocumentoResumoResposta(
        String id,
        String tipo,
        String nome,
        String numero,
        String veiculoId,
        String veiculo,
        String placa,
        Instant disponibilizadoEm,
        String formato) {
}
