package com.neritech.saas.portalCliente.veiculo;

import java.time.Instant;

public record PortalVeiculoResumoResposta(
        String id,
        String marca,
        String modelo,
        String versao,
        String placa,
        Integer anoFabricacao,
        Integer anoModelo,
        String imagemDocumentoId,
        Integer quilometragem,
        Instant quilometragemRegistradaEm) {
}
