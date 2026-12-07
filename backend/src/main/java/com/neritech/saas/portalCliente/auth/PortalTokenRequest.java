package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PortalTokenRequest(@NotBlank @Size(min = 32, max = 256) String token) {
}
