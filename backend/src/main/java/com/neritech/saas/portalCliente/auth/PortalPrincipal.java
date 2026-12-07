package com.neritech.saas.portalCliente.auth;

public record PortalPrincipal(long contaId, long sessaoId, String email, String credencialDigest) {
}
