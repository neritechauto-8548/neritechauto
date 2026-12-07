package com.neritech.saas.portalCliente.auth;

import java.time.Instant;

public record PortalVinculoResposta(String vinculoId, String email, String estado,
                                   Instant autorizadoEm, Instant aceitoEm, Instant revogadoEm) {
}
