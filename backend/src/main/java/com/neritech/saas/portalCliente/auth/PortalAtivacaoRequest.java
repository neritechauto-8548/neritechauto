package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PortalAtivacaoRequest(
        @NotBlank @Size(min = 32, max = 256) String token,
        @NotBlank @Size(max = 255) String nome,
        @NotNull @Size(min = 15, max = 128) String senha,
        @AssertTrue boolean aceite) {
}
