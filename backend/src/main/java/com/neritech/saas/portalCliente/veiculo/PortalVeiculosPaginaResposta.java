package com.neritech.saas.portalCliente.veiculo;

import java.util.List;

public record PortalVeiculosPaginaResposta(List<PortalVeiculoResumoResposta> items, int page, int size, long total) {
}
