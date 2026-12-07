package com.neritech.saas.portalCliente.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record PortalConviteCriarRequest(@Email @Size(max = 254) String email,
                                        @NotNull @PositiveOrZero Integer versaoCadastro) {
}
