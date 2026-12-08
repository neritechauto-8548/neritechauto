package com.neritech.saas.portalCliente.notificacao;

import java.util.List;

public record PortalNotificacoesPaginaResposta(
        List<PortalNotificacaoResposta> items,
        int page,
        int size,
        long total) {
}
