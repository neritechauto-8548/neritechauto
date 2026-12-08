package com.neritech.saas.portalCliente.notificacao;

import java.time.Instant;

public record PortalNotificacaoResposta(
        String id,
        String titulo,
        String mensagem,
        Instant criadaEm,
        boolean lida,
        String recursoTipo,
        String recursoId) {
}
