package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PortalRecuperacaoRequest(
        @NotBlank @Email @Size(max = 254) String email) {
}
