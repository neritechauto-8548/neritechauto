package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PortalVinculoEstadoRequest(
        @NotBlank @Pattern(regexp = "ATIVO|SUSPENSO|REVOGADO") String estado,
        @Size(max = 500) String motivo) {
}
