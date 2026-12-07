package com.neritech.saas.portalCliente.veiculo;

import java.time.Instant;
import java.time.LocalDate;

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
        Instant quilometragemRegistradaEm,
        Integer proximaRevisaoKm,
        LocalDate proximaRevisaoData) {
}
