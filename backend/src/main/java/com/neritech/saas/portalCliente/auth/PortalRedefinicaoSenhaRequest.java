package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PortalRedefinicaoSenhaRequest(
        @NotBlank @Pattern(regexp = "^[A-Za-z0-9_-]{43}$") String token,
        @NotBlank @Size(min = 15, max = 128) String novaSenha) {
}
