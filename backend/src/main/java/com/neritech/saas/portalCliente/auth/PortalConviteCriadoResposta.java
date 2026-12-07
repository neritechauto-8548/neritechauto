package com.neritech.saas.portalCliente.auth;

import java.time.Instant;

public record PortalConviteCriadoResposta(String vinculoId, String estado, Instant expiraEm,
                                          String estadoEnvio) {
}
