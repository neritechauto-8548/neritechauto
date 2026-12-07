package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PortalLoginRequest(
        @NotNull @Email @Size(max = 254) String email,
        @NotNull @Size(min = 1, max = 128) String senha) {
}
